// Tests for Urdu script mode: every keyword can be written in Urdu script and
// maps to the SAME token as its Roman spelling, so programs run identically.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { tokenize } from '../src/lexer.js';
import { run } from '../src/interpreter.js';
import { KEYWORD_SPELLINGS, TWO_WORD_SPELLINGS } from '../src/tokens.js';

function capture() {
  const lines = [];
  return { host: { print: (t) => lines.push(t), input: async () => '' }, lines };
}

test('every Urdu keyword maps to the same token as its Roman spelling', () => {
  for (const k of KEYWORD_SPELLINGS) {
    const roman = tokenize(k.roman);
    const urdu = tokenize(k.urdu);
    assert.equal(roman[0].type, k.type, `Roman ${k.roman}`);
    assert.equal(urdu[0].type, k.type, `Urdu ${k.urdu}`);
  }
});

test('Urdu two-word keywords join into one token', () => {
  for (const k of TWO_WORD_SPELLINGS) {
    const tokens = tokenize(k.urdu.join(' '));
    // one keyword token + EOF
    assert.equal(tokens.length, 2, `${k.urdu.join(' ')} should be one token`);
    assert.equal(tokens[0].type, k.type);
  }
});

test('an Urdu two-word keyword without its partner stays a single keyword', () => {
  const tokens = tokenize('جب'); // jab, without tak
  assert.equal(tokens[0].type, 'JAB');
  const tokens2 = tokenize('ورنہ'); // warna, without agar
  assert.equal(tokens2[0].type, 'WARNA');
});

test('a full program written in Urdu script runs', async () => {
  const src = [
    'لکھو "السلام علیکم"',
    'رکھو نمبر = 72',
    'اگر نمبر >= 60 {',
    '    لکھو "پاس"',
    '} ورنہ {',
    '    لکھو "فیل"',
    '}',
  ].join('\n');
  const { host, lines } = capture();
  await run(src, host);
  assert.deepEqual(lines, ['السلام علیکم', 'پاس']);
});

test('Urdu loops and lists run', async () => {
  const src = [
    'رکھو گنتی = 1',
    'جب تک گنتی <= 3 {',
    '    لکھو گنتی',
    '    گنتی = گنتی + 1',
    '}',
    'رکھو پھل = ["سیب", "آم"]',
    'ہر پ میں پھل {',
    '    لکھو پ',
    '}',
  ].join('\n');
  const { host, lines } = capture();
  await run(src, host);
  assert.deepEqual(lines, ['1', '2', '3', 'سیب', 'آم']);
});

test('Roman and Urdu keywords can be mixed in one program', async () => {
  const src = [
    'rakho x = 5',        // Roman
    'اگر x == 5 {',       // Urdu
    '    likho "theek"',  // Roman
    '}',
  ].join('\n');
  const { host, lines } = capture();
  await run(src, host);
  assert.deepEqual(lines, ['theek']);
});

test('an Urdu function (kaam/wapis) runs', async () => {
  const src = [
    'کام جوڑ(a, b) {',
    '    واپس a + b',
    '}',
    'لکھو جوڑ(2, 3)',
  ].join('\n');
  const { host, lines } = capture();
  await run(src, host);
  assert.deepEqual(lines, ['5']);
});
