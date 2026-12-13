// All the kinds of token Qalam has.
//
// A *token* is one small, meaningful piece of the program text: a number, a
// piece of text, a name, a keyword, an operator, a bracket, a newline. The
// lexer (src/lexer.js) reads the raw characters of a .qalam file and turns
// them into a flat list of these tokens. The parser (Phase 3) then reads the
// tokens, not the raw text.

// Every token type has a name. We use the name as its value too, so that when
// we print a token for debugging it reads clearly (e.g. "PLUS", "NUMBER").
export const TokenType = Object.freeze({
  // Literals (values written directly in the code)
  NUMBER: 'NUMBER', // 72, 3.5, 0.1
  STRING: 'STRING', // "Assalam o Alaikum"
  IDENT: 'IDENT', //   a variable or function name, e.g. marks, phal_list

  // Keywords (single words). All of these are reserved.
  RAKHO: 'RAKHO',
  LIKHO: 'LIKHO',
  AGAR: 'AGAR',
  WARNA: 'WARNA',
  JAB: 'JAB',
  TAK: 'TAK',
  DOHRAO: 'DOHRAO',
  BAAR: 'BAAR',
  HAR: 'HAR',
  MEIN: 'MEIN',
  KAAM: 'KAAM',
  WAPIS: 'WAPIS',
  RUKO: 'RUKO',
  AGLA: 'AGLA',
  SACH: 'SACH',
  JHOOT: 'JHOOT',
  KHALI: 'KHALI',
  AUR: 'AUR',
  YA: 'YA',
  NAHI: 'NAHI',

  // Two-word keywords, joined by the lexer into a single token.
  JAB_TAK: 'JAB_TAK', //     "jab tak"   (while)
  WARNA_AGAR: 'WARNA_AGAR', // "warna agar" (else if)

  // Operators
  PLUS: 'PLUS', //            +
  MINUS: 'MINUS', //          -
  STAR: 'STAR', //            *
  SLASH: 'SLASH', //          /
  PERCENT: 'PERCENT', //      %
  EQUAL: 'EQUAL', //          =   (assignment)
  EQUAL_EQUAL: 'EQUAL_EQUAL', // ==  (is equal?)
  BANG_EQUAL: 'BANG_EQUAL', // !=  (is not equal?)
  LESS: 'LESS', //            <
  LESS_EQUAL: 'LESS_EQUAL', // <=
  GREATER: 'GREATER', //      >
  GREATER_EQUAL: 'GREATER_EQUAL', // >=

  // Punctuation
  LPAREN: 'LPAREN', //        (
  RPAREN: 'RPAREN', //        )
  LBRACE: 'LBRACE', //        {
  RBRACE: 'RBRACE', //        }
  LBRACKET: 'LBRACKET', //    [
  RBRACKET: 'RBRACKET', //    ]
  COMMA: 'COMMA', //          ,

  // Structure
  NEWLINE: 'NEWLINE', //      end of a statement (a line break)
  EOF: 'EOF', //              end of the file
});

// Maps a source word to its keyword token type. If a word is not in here, it
// is an ordinary name (IDENT). Note that `jab`, `tak`, `warna`, etc. are here
// too, so nobody can use them as a variable name even on their own.
export const KEYWORDS = Object.freeze({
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
});

// Two-word keywords. When the lexer reads the first word and the very next
// word (on the same line) is the second word, it joins them into one token.
export const TWO_WORD_KEYWORDS = Object.freeze({
  jab: { second: 'tak', type: TokenType.JAB_TAK, text: 'jab tak' },
  warna: { second: 'agar', type: TokenType.WARNA_AGAR, text: 'warna agar' },
});

// A small helper so tokens are always shaped the same way.
// `value` is the real value for NUMBER (a number) and STRING (the decoded
// text); for every other token it is undefined.
export function makeToken(type, lexeme, line, column, value) {
  return { type, lexeme, line, column, value };
}
