import { test } from 'node:test';
import assert from 'node:assert/strict';

import { tokenize } from '../src/lexer.js';
import { TokenType } from '../src/tokens.js';
import { QalamError } from '../src/errors.js';

// --- small helpers ----------------------------------------------------------

// Token types, dropping the structural NEWLINE/EOF so tests stay readable.
function types(src) {
  return tokenize(src)
    .filter((t) => t.type !== TokenType.EOF && t.type !== TokenType.NEWLINE)
    .map((t) => t.type);
}

// The first "real" token (not NEWLINE/EOF).
function first(src) {
  return tokenize(src).find((t) => t.type !== TokenType.NEWLINE && t.type !== TokenType.EOF);
}

// --- numbers ----------------------------------------------------------------

test('numbers: whole and decimal, with their value', () => {
  const whole = first('72');
  assert.equal(whole.type, TokenType.NUMBER);
  assert.equal(whole.value, 72);

  const dec = first('3.5');
  assert.equal(dec.type, TokenType.NUMBER);
  assert.equal(dec.value, 3.5);

  assert.equal(first('0.1').value, 0.1);
});

test('numbers: a dot with no digit after it is not part of the number', () => {
  // "5." -> NUMBER 5, then the stray '.' is an unknown character.
  assert.throws(() => tokenize('5.'), QalamError);
});

// --- text (strings) ---------------------------------------------------------

test('text: plain text keeps its characters as the value', () => {
  const t = first('"Assalam o Alaikum"');
  assert.equal(t.type, TokenType.STRING);
  assert.equal(t.value, 'Assalam o Alaikum');
});

test('text: \\n and \\" and \\t and \\\\ escapes are decoded', () => {
  assert.equal(first('"a\\nb"').value, 'a\nb');
  assert.equal(first('"say \\"hi\\""').value, 'say "hi"');
  assert.equal(first('"a\\tb"').value, 'a\tb');
  assert.equal(first('"a\\\\b"').value, 'a\\b');
});

// --- names (identifiers) ----------------------------------------------------

test('names: roman, with underscores and digits, and Urdu letters', () => {
  assert.equal(first('marks').type, TokenType.IDENT);
  assert.equal(first('phal_list').type, TokenType.IDENT);
  assert.equal(first('salam2').type, TokenType.IDENT);
  // An Urdu-script name must also be a valid identifier.
  const urdu = first('نام');
  assert.equal(urdu.type, TokenType.IDENT);
  assert.equal(urdu.lexeme, 'نام');
});

// --- keywords ---------------------------------------------------------------

test('keywords: every single-word keyword maps to its type', () => {
  const cases = {
    rakho: TokenType.RAKHO,
    likho: TokenType.LIKHO,
    agar: TokenType.AGAR,
    warna: TokenType.WARNA,
    jab: TokenType.JAB,
    tak: TokenType.TAK,
    dohrao: TokenType.DOHRAO,
    baar: TokenType.BAAR,
    har: TokenType.HAR,
    mein: TokenType.MEIN,
    kaam: TokenType.KAAM,
    wapis: TokenType.WAPIS,
    ruko: TokenType.RUKO,
    agla: TokenType.AGLA,
    sach: TokenType.SACH,
    jhoot: TokenType.JHOOT,
    khali: TokenType.KHALI,
    aur: TokenType.AUR,
    ya: TokenType.YA,
    nahi: TokenType.NAHI,
  };
  for (const [word, type] of Object.entries(cases)) {
    assert.equal(first(word).type, type, `keyword "${word}"`);
  }
});

// --- two-word keywords ------------------------------------------------------

test('two-word keywords: "jab tak" and "warna agar" become single tokens', () => {
  assert.deepEqual(types('jab tak'), [TokenType.JAB_TAK]);
  assert.deepEqual(types('warna agar'), [TokenType.WARNA_AGAR]);
  // Extra spaces between the two words still join them.
  assert.deepEqual(types('warna     agar'), [TokenType.WARNA_AGAR]);
});

test('two-word keywords: the single words alone stay single tokens', () => {
  assert.deepEqual(types('jab'), [TokenType.JAB]);
  assert.deepEqual(types('warna'), [TokenType.WARNA]);
  // "warna" then a brace (else-block) must NOT swallow the brace.
  assert.deepEqual(types('warna {'), [TokenType.WARNA, TokenType.LBRACE]);
});

test('two-word keywords: a newline between the words does not join them', () => {
  assert.deepEqual(types('jab\ntak'), [TokenType.JAB, TokenType.TAK]);
});

// --- operators and punctuation ----------------------------------------------

test('operators: all of them, including the two-character ones', () => {
  assert.deepEqual(types('+ - * / %'), [
    TokenType.PLUS, TokenType.MINUS, TokenType.STAR, TokenType.SLASH, TokenType.PERCENT,
  ]);
  assert.deepEqual(types('= == != < <= > >='), [
    TokenType.EQUAL, TokenType.EQUAL_EQUAL, TokenType.BANG_EQUAL,
    TokenType.LESS, TokenType.LESS_EQUAL, TokenType.GREATER, TokenType.GREATER_EQUAL,
  ]);
});

test('punctuation: brackets, braces, parens and comma', () => {
  assert.deepEqual(types('( ) { } [ ] ,'), [
    TokenType.LPAREN, TokenType.RPAREN, TokenType.LBRACE, TokenType.RBRACE,
    TokenType.LBRACKET, TokenType.RBRACKET, TokenType.COMMA,
  ]);
});

// --- line and column --------------------------------------------------------

test('line and column: every token knows where it is', () => {
  const src = 'rakho x = 5\nlikho x';
  const toks = tokenize(src);
  // rakho at 1:1, x at 1:7, = at 1:9, 5 at 1:11
  assert.deepEqual(
    toks.slice(0, 4).map((t) => [t.type, t.line, t.column]),
    [
      [TokenType.RAKHO, 1, 1],
      [TokenType.IDENT, 1, 7],
      [TokenType.EQUAL, 1, 9],
      [TokenType.NUMBER, 1, 11],
    ],
  );
  // The second line's `likho` starts at line 2, column 1.
  const likho = toks.find((t) => t.type === TokenType.LIKHO);
  assert.deepEqual([likho.line, likho.column], [2, 1]);
});

// --- comments and newlines --------------------------------------------------

test('comments: everything after # on a line is ignored', () => {
  assert.deepEqual(types('rakho x = 5 # yeh comment hai'), [
    TokenType.RAKHO, TokenType.IDENT, TokenType.EQUAL, TokenType.NUMBER,
  ]);
});

test('newlines: runs of blank lines collapse, and none leads the stream', () => {
  const toks = tokenize('\n\n\na\n\n\nb\n');
  // No leading NEWLINE: the first token is the identifier.
  assert.equal(toks[0].type, TokenType.IDENT);
  // The three blank lines between a and b collapse to a single NEWLINE, so
  // two NEWLINE tokens never sit next to each other.
  for (let k = 1; k < toks.length; k++) {
    const twoInARow = toks[k].type === TokenType.NEWLINE && toks[k - 1].type === TokenType.NEWLINE;
    assert.ok(!twoInARow, 'two NEWLINE tokens in a row');
  }
  // The tokens, ignoring newlines, are: a, b, EOF.
  assert.deepEqual(
    toks.filter((t) => t.type !== TokenType.NEWLINE).map((t) => t.type),
    [TokenType.IDENT, TokenType.IDENT, TokenType.EOF],
  );
  // Always ends with EOF.
  assert.equal(toks[toks.length - 1].type, TokenType.EOF);
});

// --- errors -----------------------------------------------------------------

test('error: an unknown character is reported with its line', () => {
  assert.throws(
    () => tokenize('rakho x = 5 @'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.equal(err.stage, 'lexer');
      assert.equal(err.line, 1);
      assert.match(err.message, /samajh nahi aaya/);
      return true;
    },
  );
});

test('error: a lone ! (without =) is unknown', () => {
  assert.throws(() => tokenize('agar x ! y'), QalamError);
});

test('error: an unterminated text is reported at its start line', () => {
  assert.throws(
    () => tokenize('likho "Assalam'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.equal(err.line, 1);
      assert.match(err.message, /band nahi hua/);
      return true;
    },
  );
});

test('error: a newline inside a text is an unterminated text', () => {
  assert.throws(() => tokenize('likho "Assalam\no Alaikum"'), QalamError);
});

test('error: an unknown escape inside a text is reported', () => {
  assert.throws(
    () => tokenize('"a\\qb"'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.match(err.message, /ghalat escape/);
      return true;
    },
  );
});
