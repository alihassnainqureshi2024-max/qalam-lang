// The lexer: it reads the raw text of a Qalam program and produces a flat
// list of tokens (see src/tokens.js). This is the first step of running a
// program. The parser (Phase 3) works on these tokens, never on the raw text.
//
// We walk the source one character at a time, keeping track of the current
// line and column so every token -- and every error -- knows exactly where it
// came from.

import { TokenType, KEYWORDS, TWO_WORD_KEYWORDS, makeToken } from './tokens.js';
import { lexUnknownChar, lexUnterminatedString, lexBadEscape } from './errors.js';

// Is this character a letter? We use the Unicode "Letter" property, so Urdu
// letters (and later Urdu script) count as letters, not just a-z.
function isLetter(ch) {
  return ch !== undefined && /\p{L}/u.test(ch);
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

// Characters allowed inside a name after the first letter.
function isNameChar(ch) {
  return isLetter(ch) || isDigit(ch) || ch === '_';
}

class Lexer {
  constructor(source) {
    this.src = source;
    this.i = 0; // index of the next character to read
    this.line = 1; // current line (1-based)
    this.col = 1; // current column (1-based)
    this.tokens = [];
  }

  atEnd() {
    return this.i >= this.src.length;
  }

  // The current character (the one we have not consumed yet).
  peek() {
    return this.src[this.i];
  }

  // The character just after the current one.
  peekNext() {
    return this.src[this.i + 1];
  }

  // Consume the current character and return it, moving line/column along.
  advance() {
    const ch = this.src[this.i];
    this.i++;
    if (ch === '\n') {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return ch;
  }

  addToken(type, lexeme, line, column, value) {
    this.tokens.push(makeToken(type, lexeme, line, column, value));
  }

  // Emit a NEWLINE, but collapse runs of blank lines into one and never start
  // the stream with a NEWLINE. This keeps the token list tidy and makes the
  // parser's job simpler.
  addNewline(line, column) {
    const last = this.tokens[this.tokens.length - 1];
    if (!last || last.type === TokenType.NEWLINE) return;
    this.addToken(TokenType.NEWLINE, '\\n', line, column);
  }

  tokenize() {
    while (!this.atEnd()) {
      this.scanToken();
    }
    // A trailing NEWLINE (if any) then the end-of-file marker.
    this.addToken(TokenType.EOF, '', this.line, this.col);
    return this.tokens;
  }

  scanToken() {
    const line = this.line;
    const col = this.col;
    const ch = this.peek();

    // Whitespace (but not newlines) is ignored.
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      this.advance();
      return;
    }

    // A line break ends a statement.
    if (ch === '\n') {
      this.advance();
      this.addNewline(line, col);
      return;
    }

    // A comment runs to the end of the line.
    if (ch === '#') {
      while (!this.atEnd() && this.peek() !== '\n') this.advance();
      return;
    }

    if (ch === '"') {
      this.scanString(line, col);
      return;
    }

    if (isDigit(ch)) {
      this.scanNumber(line, col);
      return;
    }

    if (isLetter(ch)) {
      this.scanName(line, col);
      return;
    }

    this.scanSymbol(line, col);
  }

  scanString(line, col) {
    const start = this.i; // index of the opening "
    this.advance(); // the opening "
    let value = '';
    while (true) {
      if (this.atEnd() || this.peek() === '\n') {
        // Hit the end of the line (or file) before a closing quote.
        throw lexUnterminatedString(line, col);
      }
      const ch = this.advance();
      if (ch === '"') break; // closing quote
      if (ch === '\\') {
        // An escape: look at the next character.
        if (this.atEnd() || this.peek() === '\n') {
          throw lexUnterminatedString(line, col);
        }
        const esc = this.advance();
        if (esc === 'n') value += '\n';
        else if (esc === 't') value += '\t';
        else if (esc === '"') value += '"';
        else if (esc === '\\') value += '\\';
        else throw lexBadEscape(esc, this.line, this.col - 1);
      } else {
        value += ch;
      }
    }
    const lexeme = this.src.slice(start, this.i); // includes the quotes
    this.addToken(TokenType.STRING, lexeme, line, col, value);
  }

  scanNumber(line, col) {
    const start = this.i;
    while (isDigit(this.peek())) this.advance();
    // A decimal part, only if there is a digit right after the dot.
    if (this.peek() === '.' && isDigit(this.peekNext())) {
      this.advance(); // the .
      while (isDigit(this.peek())) this.advance();
    }
    const lexeme = this.src.slice(start, this.i);
    this.addToken(TokenType.NUMBER, lexeme, line, col, Number(lexeme));
  }

  scanName(line, col) {
    const start = this.i;
    while (isNameChar(this.peek())) this.advance();
    const word = this.src.slice(start, this.i);

    // Two-word keyword? e.g. "jab tak", "warna agar".
    const combo = TWO_WORD_KEYWORDS[word];
    if (combo) {
      const saved = { i: this.i, line: this.line, col: this.col };
      // Skip spaces/tabs on the same line only.
      while (this.peek() === ' ' || this.peek() === '\t' || this.peek() === '\r') {
        this.advance();
      }
      if (isLetter(this.peek())) {
        const s2 = this.i;
        while (isNameChar(this.peek())) this.advance();
        const word2 = this.src.slice(s2, this.i);
        if (word2 === combo.second) {
          this.addToken(combo.type, combo.text, line, col);
          return;
        }
      }
      // Not the partner word -- undo the peek and treat the first word alone.
      this.i = saved.i;
      this.line = saved.line;
      this.col = saved.col;
    }

    const type = KEYWORDS[word] || TokenType.IDENT;
    this.addToken(type, word, line, col);
  }

  scanSymbol(line, col) {
    const ch = this.advance();
    switch (ch) {
      case '+': return this.addToken(TokenType.PLUS, ch, line, col);
      case '-': return this.addToken(TokenType.MINUS, ch, line, col);
      case '*': return this.addToken(TokenType.STAR, ch, line, col);
      case '/': return this.addToken(TokenType.SLASH, ch, line, col);
      case '%': return this.addToken(TokenType.PERCENT, ch, line, col);
      case '(': return this.addToken(TokenType.LPAREN, ch, line, col);
      case ')': return this.addToken(TokenType.RPAREN, ch, line, col);
      case '{': return this.addToken(TokenType.LBRACE, ch, line, col);
      case '}': return this.addToken(TokenType.RBRACE, ch, line, col);
      case '[': return this.addToken(TokenType.LBRACKET, ch, line, col);
      case ']': return this.addToken(TokenType.RBRACKET, ch, line, col);
      case ',': return this.addToken(TokenType.COMMA, ch, line, col);
      case '=':
        if (this.peek() === '=') { this.advance(); return this.addToken(TokenType.EQUAL_EQUAL, '==', line, col); }
        return this.addToken(TokenType.EQUAL, '=', line, col);
      case '<':
        if (this.peek() === '=') { this.advance(); return this.addToken(TokenType.LESS_EQUAL, '<=', line, col); }
        return this.addToken(TokenType.LESS, '<', line, col);
      case '>':
        if (this.peek() === '=') { this.advance(); return this.addToken(TokenType.GREATER_EQUAL, '>=', line, col); }
        return this.addToken(TokenType.GREATER, '>', line, col);
      case '!':
        if (this.peek() === '=') { this.advance(); return this.addToken(TokenType.BANG_EQUAL, '!=', line, col); }
        // A lone ! is not valid; only != exists.
        throw lexUnknownChar('!', line, col);
      default:
        throw lexUnknownChar(ch, line, col);
    }
  }
}

// The one function the rest of the program uses.
export function tokenize(source) {
  return new Lexer(source).tokenize();
}

export { Lexer };
