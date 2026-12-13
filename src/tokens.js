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

// Every keyword in BOTH scripts: its Roman Urdu spelling and its Urdu-script
// spelling. Both spellings map to the SAME token type, so a program can be
// written in Roman letters, in Urdu script, or even a mix of the two.
// (This list is the single source of truth -- the maps below are built from
// it, and the playground shows it so the spelling can be checked.)
export const KEYWORD_SPELLINGS = Object.freeze([
  { type: TokenType.RAKHO, roman: 'rakho', urdu: 'رکھو' },
  { type: TokenType.LIKHO, roman: 'likho', urdu: 'لکھو' },
  { type: TokenType.AGAR, roman: 'agar', urdu: 'اگر' },
  { type: TokenType.WARNA, roman: 'warna', urdu: 'ورنہ' },
  { type: TokenType.JAB, roman: 'jab', urdu: 'جب' },
  { type: TokenType.TAK, roman: 'tak', urdu: 'تک' },
  { type: TokenType.DOHRAO, roman: 'dohrao', urdu: 'دہراؤ' },
  { type: TokenType.BAAR, roman: 'baar', urdu: 'بار' },
  { type: TokenType.HAR, roman: 'har', urdu: 'ہر' },
  { type: TokenType.MEIN, roman: 'mein', urdu: 'میں' },
  { type: TokenType.KAAM, roman: 'kaam', urdu: 'کام' },
  { type: TokenType.WAPIS, roman: 'wapis', urdu: 'واپس' },
  { type: TokenType.RUKO, roman: 'ruko', urdu: 'رکو' },
  { type: TokenType.AGLA, roman: 'agla', urdu: 'اگلا' },
  { type: TokenType.SACH, roman: 'sach', urdu: 'سچ' },
  { type: TokenType.JHOOT, roman: 'jhoot', urdu: 'جھوٹ' },
  { type: TokenType.KHALI, roman: 'khali', urdu: 'خالی' },
  { type: TokenType.AUR, roman: 'aur', urdu: 'اور' },
  { type: TokenType.YA, roman: 'ya', urdu: 'یا' },
  { type: TokenType.NAHI, roman: 'nahi', urdu: 'نہیں' },
]);

// The two-word keywords, in both scripts.
export const TWO_WORD_SPELLINGS = Object.freeze([
  { type: TokenType.JAB_TAK, roman: ['jab', 'tak'], urdu: ['جب', 'تک'] },
  { type: TokenType.WARNA_AGAR, roman: ['warna', 'agar'], urdu: ['ورنہ', 'اگر'] },
]);

// Maps a source word (in either script) to its keyword token type. If a word
// is not in here, it is an ordinary name (IDENT). `jab`, `tak`, `warna`, etc.
// (and their Urdu forms) are here too, so nobody can use them as a variable.
export const KEYWORDS = Object.freeze(
  Object.fromEntries(
    KEYWORD_SPELLINGS.flatMap((k) => [
      [k.roman, k.type],
      [k.urdu, k.type],
    ]),
  ),
);

// Two-word keywords. When the lexer reads the first word and the very next
// word (on the same line) is its partner, it joins them into one token. Keyed
// by the first word, in each script.
export const TWO_WORD_KEYWORDS = Object.freeze(
  Object.fromEntries(
    TWO_WORD_SPELLINGS.flatMap((k) => [
      [k.roman[0], { second: k.roman[1], type: k.type, text: k.roman.join(' ') }],
      [k.urdu[0], { second: k.urdu[1], type: k.type, text: k.urdu.join(' ') }],
    ]),
  ),
);

// A small helper so tokens are always shaped the same way.
// `value` is the real value for NUMBER (a number) and STRING (the decoded
// text); for every other token it is undefined.
export function makeToken(type, lexeme, line, column, value) {
  return { type, lexeme, line, column, value };
}
