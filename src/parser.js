// The parser (step 1: expressions only).
//
// It reads the flat list of tokens from the lexer and builds an AST (see
// src/ast.js) -- a tree that captures the structure of the program.
//
// We use RECURSIVE DESCENT: one small function per precedence level, each
// calling the next-tighter level. The order of the functions, from loosest to
// tightest, *is* the precedence from SPEC.md:
//
//   expression -> ya -> aur -> nahi -> == != -> < > <= >= -> + - -> * / %
//              -> unary minus -> calls & indexing -> brackets & literals
//
// Because a looser level is parsed by first parsing a tighter level, the
// tighter operators end up deeper in the tree, so they are done first. That
// is how `2 + 3 * 4` becomes 14: `*` is parsed below `+`.
//
// Left-to-right order (so `10 - 3 - 2` is 5, not 9) comes from the `while`
// loops: we fold each new operator onto the LEFT of what we have so far.

import { tokenize } from './lexer.js';
import { TokenType } from './tokens.js';
import {
  numberLiteral, stringLiteral, booleanLiteral, nullLiteral,
  identifier, listLiteral, unary, binary, logical, call, index,
} from './ast.js';
import {
  parseExpectedExpression, parseExpectRParen, parseExpectRBracket,
  parseUnexpectedTrailing,
} from './errors.js';

const T = TokenType;

// A short, human-friendly description of a token, for error messages.
function describe(token) {
  if (token.type === T.EOF) return 'file ka akhir';
  if (token.type === T.NEWLINE) return 'line ka akhir';
  return `'${token.lexeme}'`;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  // --- little helpers -------------------------------------------------------

  peek() {
    return this.tokens[this.pos];
  }

  previous() {
    return this.tokens[this.pos - 1];
  }

  atEnd() {
    return this.peek().type === T.EOF;
  }

  check(type) {
    return this.peek().type === type;
  }

  advance() {
    if (!this.atEnd()) this.pos++;
    return this.previous();
  }

  // If the next token is one of these types, consume it and return true.
  match(...types) {
    if (types.includes(this.peek().type)) {
      this.advance();
      return true;
    }
    return false;
  }

  skipNewlines() {
    while (this.check(T.NEWLINE)) this.advance();
  }

  // --- precedence levels, loosest first -------------------------------------

  expression() {
    return this.logicOr();
  }

  // level 1: a ya b
  logicOr() {
    let left = this.logicAnd();
    while (this.check(T.YA)) {
      const op = this.advance();
      const right = this.logicAnd();
      left = logical(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 2: a aur b
  logicAnd() {
    let left = this.logicNot();
    while (this.check(T.AUR)) {
      const op = this.advance();
      const right = this.logicNot();
      left = logical(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 3: nahi x  (prefix; binds looser than comparison, so
  // `nahi a == b` means `nahi (a == b)`)
  logicNot() {
    if (this.check(T.NAHI)) {
      const op = this.advance();
      const operand = this.logicNot(); // allow `nahi nahi x`
      return unary(op.lexeme, operand, op.line, op.column);
    }
    return this.equality();
  }

  // level 4: a == b, a != b
  equality() {
    let left = this.comparison();
    while (this.match(T.EQUAL_EQUAL, T.BANG_EQUAL)) {
      const op = this.previous();
      const right = this.comparison();
      left = binary(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 5: a < b, a > b, a <= b, a >= b
  comparison() {
    let left = this.term();
    while (this.match(T.LESS, T.GREATER, T.LESS_EQUAL, T.GREATER_EQUAL)) {
      const op = this.previous();
      const right = this.term();
      left = binary(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 6: a + b, a - b
  term() {
    let left = this.factor();
    while (this.match(T.PLUS, T.MINUS)) {
      const op = this.previous();
      const right = this.factor();
      left = binary(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 7: a * b, a / b, a % b
  factor() {
    let left = this.unary();
    while (this.match(T.STAR, T.SLASH, T.PERCENT)) {
      const op = this.previous();
      const right = this.unary();
      left = binary(op.lexeme, left, right, op.line, op.column);
    }
    return left;
  }

  // level 8: -x  (prefix negative)
  unary() {
    if (this.match(T.MINUS)) {
      const op = this.previous();
      const operand = this.unary(); // allow `- - 5`
      return unary(op.lexeme, operand, op.line, op.column);
    }
    return this.postfix();
  }

  // level 9: calls f(...) and indexing x[...], left to right so that
  // `f(x)[0]` and `a[0][1]` work.
  postfix() {
    let node = this.primary();
    while (true) {
      if (this.match(T.LPAREN)) {
        const args = this.finishArguments();
        node = call(node, args, node.line, node.column);
      } else if (this.match(T.LBRACKET)) {
        const indexExpr = this.expression();
        this.expect(T.RBRACKET, parseExpectRBracket);
        node = index(node, indexExpr, node.line, node.column);
      } else {
        break;
      }
    }
    return node;
  }

  // The arguments of a call, after the '(' has been consumed.
  finishArguments() {
    const args = [];
    if (!this.check(T.RPAREN)) {
      do {
        args.push(this.expression());
      } while (this.match(T.COMMA));
    }
    this.expect(T.RPAREN, parseExpectRParen);
    return args;
  }

  // level 10 (tightest): the atoms -- literals, names, ( ... ), and lists.
  primary() {
    if (this.match(T.NUMBER)) {
      const t = this.previous();
      return numberLiteral(t.value, t.line, t.column);
    }
    if (this.match(T.STRING)) {
      const t = this.previous();
      return stringLiteral(t.value, t.line, t.column);
    }
    if (this.match(T.SACH)) {
      const t = this.previous();
      return booleanLiteral(true, t.line, t.column);
    }
    if (this.match(T.JHOOT)) {
      const t = this.previous();
      return booleanLiteral(false, t.line, t.column);
    }
    if (this.match(T.KHALI)) {
      const t = this.previous();
      return nullLiteral(t.line, t.column);
    }
    if (this.match(T.IDENT)) {
      const t = this.previous();
      return identifier(t.lexeme, t.line, t.column);
    }
    if (this.match(T.LPAREN)) {
      const expr = this.expression();
      this.expect(T.RPAREN, parseExpectRParen);
      return expr; // the brackets only grouped; no node of their own
    }
    if (this.match(T.LBRACKET)) {
      return this.finishList(this.previous());
    }

    // Nothing here produces a value.
    const t = this.peek();
    throw parseExpectedExpression(describe(t), t.line, t.column);
  }

  // A list literal, after the '[' (passed in as `open`) has been consumed.
  finishList(open) {
    const elements = [];
    if (!this.check(T.RBRACKET)) {
      do {
        elements.push(this.expression());
      } while (this.match(T.COMMA));
    }
    this.expect(T.RBRACKET, parseExpectRBracket);
    return listLiteral(elements, open.line, open.column);
  }

  // Consume a token of `type`, or raise the given error built from the token
  // we actually found.
  expect(type, errorFactory) {
    if (this.check(type)) {
      this.advance();
      return;
    }
    const t = this.peek();
    throw errorFactory(describe(t), t.line, t.column);
  }
}

// Parse a single expression from source text. Leading/trailing blank lines
// are allowed; anything else left over is an error. (Step 2 adds full
// programs made of statements.)
export function parseExpression(source) {
  const parser = new Parser(tokenize(source));
  parser.skipNewlines();
  const expr = parser.expression();
  parser.skipNewlines();
  if (!parser.atEnd()) {
    const t = parser.peek();
    throw parseUnexpectedTrailing(describe(t), t.line, t.column);
  }
  return expr;
}

export { Parser };
