import { test } from 'node:test';
import assert from 'node:assert/strict';

import { run } from '../src/interpreter.js';
import { QalamError } from '../src/errors.js';

function makeHost(inputs = []) {
  const lines = [];
  let i = 0;
  const host = {
    print: (t) => lines.push(t),
    input: async () => (i < inputs.length ? inputs[i++] : ''),
  };
  return { host, lines };
}

async function outputOf(src, inputs = []) {
  const { host, lines } = makeHost(inputs);
  await run(src, host);
  return lines;
}

async function failsWith(src, re) {
  await assert.rejects(
    () => outputOf(src),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.equal(err.stage, 'runtime');
      assert.match(err.message, re);
      return true;
    },
  );
}

// --- lambai -----------------------------------------------------------------

test('lambai: length of text and of a list', async () => {
  assert.deepEqual(await outputOf('likho lambai("Ali")'), ['3']);
  assert.deepEqual(await outputOf('likho lambai([10, 20, 30])'), ['3']);
  assert.deepEqual(await outputOf('likho lambai("")'), ['0']);
});

test('error: lambai of a number', async () => {
  await failsWith('likho lambai(5)', /lambai sirf text ya list/);
});

// --- adad -------------------------------------------------------------------

test('adad: text to number (and a number stays a number)', async () => {
  assert.deepEqual(await outputOf('likho adad("12") + 1'), ['13']);
  assert.deepEqual(await outputOf('likho adad("3.5")'), ['3.5']);
  assert.deepEqual(await outputOf('likho adad(7)'), ['7']);
});

test('error: adad of text that is not a number', async () => {
  await failsWith('likho adad("baarah")', /number mein nahi badla/);
  await failsWith('likho adad("")', /number mein nahi badla/);
});

// --- lafz -------------------------------------------------------------------

test('lafz: any value to its printed text', async () => {
  assert.deepEqual(await outputOf('likho lafz(72) + " marks"'), ['72 marks']);
  assert.deepEqual(await outputOf('likho lafz(sach)'), ['sach']);
  assert.deepEqual(await outputOf('likho lafz([1, 2])'), ['[1, 2]']);
});

// --- koi_bhi ----------------------------------------------------------------

test('koi_bhi: a whole number within the range, inclusive', async () => {
  for (let t = 0; t < 100; t++) {
    const [line] = await outputOf('likho koi_bhi(1, 6)');
    const n = Number(line);
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 6, `got ${line}`);
  }
  assert.deepEqual(await outputOf('likho koi_bhi(4, 4)'), ['4']); // range of one
});

test('error: koi_bhi with a wrong order or non-whole numbers', async () => {
  await failsWith('likho koi_bhi(6, 1)', /doosre se bara nahi/);
  await failsWith('likho koi_bhi(1, 2.5)', /poore number/);
});

// --- jodo -------------------------------------------------------------------

test('jodo: adds to the end and the list itself changes', async () => {
  const out = await outputOf('rakho p = [1, 2]\njodo(p, 3)\nlikho p\nlikho lambai(p)');
  assert.deepEqual(out, ['[1, 2, 3]', '3']);
});

test('error: jodo on something that is not a list', async () => {
  await failsWith('jodo(5, 1)', /pehli cheez ek list/);
});

// --- poocho -----------------------------------------------------------------

test('poocho: returns the typed line as text', async () => {
  const out = await outputOf('rakho naam = poocho("Naam? ")\nlikho "Salam,", naam', ['Sara']);
  assert.deepEqual(out, ['Salam, Sara']);
});

test('poocho + adad: reading a number', async () => {
  const out = await outputOf('rakho n = adad(poocho("Number? "))\nlikho n * 2', ['21']);
  assert.deepEqual(out, ['42']);
});

// --- a built-in name can be shadowed by the user ----------------------------

test('a program may make a variable that shadows a built-in name', async () => {
  // Here `lambai` is used as an ordinary variable; it does not clash.
  assert.deepEqual(await outputOf('rakho lambai = 5\nlikho lambai'), ['5']);
});
