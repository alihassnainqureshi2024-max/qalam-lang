import { test } from 'node:test';
import assert from 'node:assert/strict';

import { run } from '../src/interpreter.js';
import { QalamError } from '../src/errors.js';

// A test host that captures printed lines instead of showing them, and feeds
// canned answers to any input (not used in this step).
function makeHost() {
  const lines = [];
  const host = {
    print: (text) => lines.push(text),
    input: async () => '',
  };
  return { host, lines };
}

// Run a program and return the lines it printed.
async function outputOf(src, options = {}) {
  const { host, lines } = makeHost();
  await run(src, host, options);
  return lines;
}

// Assert a program fails at runtime with a message matching `re`.
async function failsWith(src, re, options = {}) {
  await assert.rejects(
    () => outputOf(src, options),
    (err) => {
      assert.ok(err instanceof QalamError, 'should be a QalamError');
      assert.equal(err.stage, 'runtime');
      assert.match(err.message, re);
      return true;
    },
  );
}

// --- printing and basics ----------------------------------------------------

test('likho prints a line; several values join with one space', async () => {
  assert.deepEqual(await outputOf('likho "Assalam o Alaikum"'), ['Assalam o Alaikum']);
  assert.deepEqual(await outputOf('likho "Marks:", 72'), ['Marks: 72']);
  assert.deepEqual(await outputOf('likho'), ['']); // blank line
});

test('rakho makes a variable that likho can use', async () => {
  const out = await outputOf('rakho naam = "Ali"\nrakho marks = 72\nlikho "Mera naam", naam, "hai"\nlikho "Marks:", marks');
  assert.deepEqual(out, ['Mera naam Ali hai', 'Marks: 72']);
});

// --- arithmetic: precedence, order, number printing -------------------------

test('arithmetic precedence and left-to-right order', async () => {
  assert.deepEqual(await outputOf('likho 2 + 3 * 4'), ['14']);
  assert.deepEqual(await outputOf('likho (2 + 3) * 4'), ['20']);
  assert.deepEqual(await outputOf('likho 10 - 3 - 2'), ['5']);
  assert.deepEqual(await outputOf('likho 100 / 10 / 2'), ['5']);
});

test('numbers print tidily (no floating-point noise)', async () => {
  assert.deepEqual(await outputOf('likho 0.1 + 0.2'), ['0.3']);
  assert.deepEqual(await outputOf('likho 1 / 3'), ['0.333333333333']);
  assert.deepEqual(await outputOf('likho 10 / 2'), ['5']); // whole number, no .0
  assert.deepEqual(await outputOf('likho 7 / 2'), ['3.5']);
  assert.deepEqual(await outputOf('likho -0'), ['0']);
});

test('text joins with +, but only text + text', async () => {
  assert.deepEqual(await outputOf('likho "Assalam " + "Alaikum"'), ['Assalam Alaikum']);
});

// --- booleans, khali, comparisons, logic ------------------------------------

test('booleans, khali, comparisons and logic print correctly', async () => {
  assert.deepEqual(await outputOf('likho sach'), ['sach']);
  assert.deepEqual(await outputOf('likho nahi sach'), ['jhoot']);
  assert.deepEqual(await outputOf('likho khali'), ['khali']);
  assert.deepEqual(await outputOf('likho 3 > 2'), ['sach']);
  assert.deepEqual(await outputOf('likho 2 == 2'), ['sach']);
  assert.deepEqual(await outputOf('likho 2 == "2"'), ['jhoot']); // different types
  assert.deepEqual(await outputOf('likho sach aur jhoot'), ['jhoot']);
  assert.deepEqual(await outputOf('likho jhoot ya sach'), ['sach']);
});

test('aur/ya short-circuit: the right side is not evaluated when not needed', async () => {
  // If `ya` evaluated the right side, `bad` (an unknown variable) would throw.
  assert.deepEqual(await outputOf('likho sach ya bad'), ['sach']);
  assert.deepEqual(await outputOf('likho jhoot aur bad'), ['jhoot']);
});

// --- agar / warna -----------------------------------------------------------

test('agar / warna agar / warna picks the right branch', async () => {
  const program = 'rakho marks = 72\n'
    + 'agar marks >= 80 { likho "A grade" }\n'
    + 'warna agar marks >= 60 { likho "B grade" }\n'
    + 'warna { likho "Fail" }';
  assert.deepEqual(await outputOf(program), ['B grade']);
});

// --- loops ------------------------------------------------------------------

test('jab tak counts and stops', async () => {
  const out = await outputOf('rakho i = 1\njab tak i <= 5 {\n  likho i\n  i = i + 1\n}');
  assert.deepEqual(out, ['1', '2', '3', '4', '5']);
});

test('dohrao repeats N times', async () => {
  assert.deepEqual(await outputOf('dohrao 3 baar { likho "Pakistan" }'),
    ['Pakistan', 'Pakistan', 'Pakistan']);
  assert.deepEqual(await outputOf('dohrao 0 baar { likho "x" }'), []); // zero is fine
});

// --- scope ------------------------------------------------------------------

test('a block has its own scope: inner variables do not leak out', async () => {
  await failsWith('agar sach { rakho secret = 5 }\nlikho secret', /koi variable nahi hai/);
});

test('inner rakho shadows an outer variable without changing it', async () => {
  const out = await outputOf('rakho x = 1\nagar sach {\n  rakho x = 2\n  likho x\n}\nlikho x');
  assert.deepEqual(out, ['2', '1']);
});

test('assignment from inside a block changes the outer variable', async () => {
  const out = await outputOf('rakho x = 1\nagar sach { x = 9 }\nlikho x');
  assert.deepEqual(out, ['9']);
});

// --- lists ------------------------------------------------------------------

test('lists: printing, indexing, and element assignment', async () => {
  assert.deepEqual(await outputOf('likho [1, 2, 3]'), ['[1, 2, 3]']);
  assert.deepEqual(await outputOf('likho ["seb", "aam"]'), ['["seb", "aam"]']); // text quoted inside a list
  assert.deepEqual(await outputOf('rakho p = ["seb", "kela", "aam"]\nlikho p[0]\nlikho p[2]'),
    ['seb', 'aam']);
  assert.deepEqual(await outputOf('rakho p = [1, 2, 3]\np[1] = 9\nlikho p[1]'), ['9']);
});

// --- runtime errors ---------------------------------------------------------

test('error: using a variable that was never made', async () => {
  await failsWith('likho x', /'x' naam ka koi variable nahi hai/);
});

test('error: assigning to a variable before rakho', async () => {
  await failsWith('x = 5', /abhi tak banaya nahi gaya/);
});

test('error: re-declaring a variable in the same scope', async () => {
  await failsWith('rakho x = 1\nrakho x = 2', /pehle hi bana diya gaya/);
});

test('error: dividing by zero', async () => {
  await failsWith('likho 1 / 0', /Sifar .* taqseem/);
  await failsWith('likho 5 % 0', /Sifar .* taqseem/);
});

test('error: + with text and a number (the strict rule)', async () => {
  await failsWith('likho "Marks: " + 72', /text aur number/);
});

test('error: arithmetic or comparison needs numbers', async () => {
  await failsWith('likho sach - 1', /number hone chahiye/);
  await failsWith('likho "a" < "b"', /number hone chahiye/);
});

test('error: a condition must be sach/jhoot', async () => {
  await failsWith('agar 5 { likho 1 }', /sach ya jhoot/);
  await failsWith('likho 1 aur sach', /sach ya jhoot/);
});

test('error: indexing something that is not a list, or out of range', async () => {
  await failsWith('rakho x = 5\nlikho x[0]', /sirf list mein se/);
  await failsWith('rakho p = [1, 2]\nlikho p[5]', /List se bahar/);
});

test('error: dohrao needs a whole number, zero or more', async () => {
  await failsWith('dohrao -1 baar { likho 1 }', /poora number chahiye/);
  await failsWith('dohrao 3.5 baar { likho 1 }', /poora number chahiye/);
});

// --- the step limit (infinite loops) ----------------------------------------

test('the step limit stops an infinite loop with a friendly message', async () => {
  await failsWith('jab tak sach { }', /koi loop kabhi khatam nahi hota/, { stepLimit: 200 });
});
