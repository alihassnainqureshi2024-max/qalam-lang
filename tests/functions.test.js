import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { run } from '../src/interpreter.js';
import { QalamError } from '../src/errors.js';

function makeHost() {
  const lines = [];
  return { host: { print: (t) => lines.push(t), input: async () => '' }, lines };
}

async function outputOf(src, options = {}) {
  const { host, lines } = makeHost();
  await run(src, host, options);
  return lines;
}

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

// --- basic functions --------------------------------------------------------

test('a function with parameters returns a value with wapis', async () => {
  assert.deepEqual(await outputOf('kaam jama(a, b) { wapis a + b }\nlikho jama(2, 3)'), ['5']);
});

test('a function with no wapis returns khali', async () => {
  const out = await outputOf('kaam salam() { likho "hi" }\nlikho salam()');
  assert.deepEqual(out, ['hi', 'khali']);
});

test('a bare call runs the function for its effect', async () => {
  assert.deepEqual(await outputOf('kaam salam(n) { likho "Salam,", n }\nsalam("Ali")'), ['Salam, Ali']);
});

test('early wapis: code after it does not run', async () => {
  const out = await outputOf('kaam f() {\n  wapis 1\n  likho "yeh nahi chalna chahiye"\n}\nlikho f()');
  assert.deepEqual(out, ['1']);
});

test('wapis can leave from deep inside nested blocks/loops at once', async () => {
  const withWhile = 'kaam dhoondo(had) {\n'
    + '  rakho i = 0\n'
    + '  jab tak i < 100 {\n'
    + '    agar i == had { wapis i }\n'
    + '    i = i + 1\n'
    + '  }\n'
    + '  wapis 0 - 1\n'
    + '}\n'
    + 'likho dhoondo(7)';
  assert.deepEqual(await outputOf(withWhile), ['7']);
});

// --- recursion --------------------------------------------------------------

test('recursion: factorial', async () => {
  const fac = 'kaam factorial(n) {\n  agar n <= 1 { wapis 1 }\n  wapis n * factorial(n - 1)\n}\n';
  assert.deepEqual(await outputOf(fac + 'likho factorial(5)'), ['120']);
  assert.deepEqual(await outputOf(fac + 'likho factorial(0)'), ['1']);
});

test('recursion: fibonacci', async () => {
  const fib = 'kaam fib(n) {\n  agar n < 2 { wapis n }\n  wapis fib(n - 1) + fib(n - 2)\n}\n';
  assert.deepEqual(await outputOf(fib + 'likho fib(10)'), ['55']);
});

// --- closures ---------------------------------------------------------------

test('closure: a counter keeps its own private number between calls', async () => {
  const program = 'kaam banao() {\n'
    + '  rakho n = 0\n'
    + '  kaam barhao() {\n'
    + '    n = n + 1\n'
    + '    wapis n\n'
    + '  }\n'
    + '  wapis barhao\n'
    + '}\n'
    + 'rakho ginti = banao()\n'
    + 'likho ginti()\n'
    + 'likho ginti()\n'
    + 'likho ginti()';
  assert.deepEqual(await outputOf(program), ['1', '2', '3']);
});

test('closure: two counters are independent', async () => {
  const program = 'kaam banao() {\n'
    + '  rakho n = 0\n'
    + '  kaam barhao() { n = n + 1\n    wapis n }\n'
    + '  wapis barhao\n'
    + '}\n'
    + 'rakho a = banao()\n'
    + 'rakho b = banao()\n'
    + 'likho a()\n'   // 1
    + 'likho a()\n'   // 2
    + 'likho b()\n'   // 1 (its own n)
    + 'likho a()';    // 3
  assert.deepEqual(await outputOf(program), ['1', '2', '1', '3']);
});

// --- errors -----------------------------------------------------------------

test('error: calling with the wrong number of values', async () => {
  await failsWith('kaam f(a, b) { wapis a }\nlikho f(1)', /2 value chahiye the, magar 1/);
  await failsWith('kaam f(a, b) { wapis a }\nlikho f(1, 2, 3)', /2 value chahiye the, magar 3/);
});

test('error: calling something that is not a function', async () => {
  await failsWith('rakho x = 5\nlikho x()', /bulaya nahi ja sakta/);
});

test('error: recursion that goes too deep stops with a friendly message', async () => {
  await failsWith('kaam f() { wapis f() }\nlikho f()', /recursion bohot gehri/, { callDepthLimit: 50 });
});

// --- the real example files -------------------------------------------------

async function runFile(relPath, options = {}) {
  const src = await readFile(new URL(relPath, import.meta.url), 'utf8');
  return outputOf(src, options);
}

test('example 07_kaam.qalam prints what its comment promises', async () => {
  assert.deepEqual(await runFile('../examples/07_kaam.qalam'), [
    'Assalam o Alaikum, Ayesha',
    '2 aur 3 ka jama: 5',
  ]);
});

test('example 10_recursion.qalam prints what its comment promises', async () => {
  assert.deepEqual(await runFile('../examples/10_recursion.qalam'), ['5 ka factorial: 120']);
});
