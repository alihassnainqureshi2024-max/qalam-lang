import { test } from 'node:test';
import assert from 'node:assert/strict';

import { run } from '../src/interpreter.js';
import { QalamError } from '../src/errors.js';

function makeHost() {
  const lines = [];
  return { host: { print: (t) => lines.push(t), input: async () => '' }, lines };
}

async function outputOf(src) {
  const { host, lines } = makeHost();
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

// --- har ... mein -----------------------------------------------------------

test('har ... mein visits each item in order', async () => {
  assert.deepEqual(await outputOf('har phal mein ["seb", "kela", "aam"] { likho phal }'),
    ['seb', 'kela', 'aam']);
});

test('har ... mein can sum a list', async () => {
  const out = await outputOf('rakho total = 0\nhar n mein [10, 20, 30] { total = total + n }\nlikho total');
  assert.deepEqual(out, ['60']);
});

test('the har loop variable does not leak out of the loop', async () => {
  await failsWith('har x mein [1] { likho x }\nlikho x', /koi variable nahi hai/);
});

test('error: har ... mein over something that is not a list', async () => {
  await failsWith('har x mein 5 { likho x }', /sirf list par chal sakta hai/);
});

// --- ruko (break) and agla (continue) in every loop -------------------------

test('ruko breaks out of jab tak', async () => {
  const out = await outputOf('rakho i = 0\njab tak sach {\n  i = i + 1\n  agar i == 3 { ruko }\n}\nlikho i');
  assert.deepEqual(out, ['3']);
});

test('agla skips to the next turn of jab tak', async () => {
  // Adds 1,2,4,5 (skips 3) = 12.
  const out = await outputOf('rakho s = 0\nrakho i = 0\njab tak i < 5 {\n  i = i + 1\n  agar i == 3 { agla }\n  s = s + i\n}\nlikho s');
  assert.deepEqual(out, ['12']);
});

test('ruko breaks out of dohrao', async () => {
  const out = await outputOf('rakho n = 0\ndohrao 10 baar {\n  n = n + 1\n  agar n == 2 { ruko }\n}\nlikho n');
  assert.deepEqual(out, ['2']);
});

test('ruko and agla work inside har ... mein', async () => {
  assert.deepEqual(
    await outputOf('rakho s = 0\nhar x mein [1, 2, 3, 4] { agar x == 3 { ruko }\n  s = s + x }\nlikho s'),
    ['3'], // 1 + 2
  );
  assert.deepEqual(
    await outputOf('rakho s = 0\nhar x mein [1, 2, 3, 4] { agar x == 2 { agla }\n  s = s + x }\nlikho s'),
    ['8'], // 1 + 3 + 4
  );
});

test('ruko only breaks the innermost loop', async () => {
  // Inner loop breaks at j==1; outer runs its two turns.
  const program = 'rakho log = []\n'
    + 'har i mein [1, 2] {\n'
    + '  har j mein [10, 20, 30] {\n'
    + '    agar j == 20 { ruko }\n'
    + '    jodo(log, j)\n'
    + '  }\n'
    + '}\n'
    + 'likho log';
  assert.deepEqual(await outputOf(program), ['[10, 10]']);
});
