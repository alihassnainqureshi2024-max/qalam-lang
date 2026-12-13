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
  program, varDecl, assign, printStmt, ifStmt, whileStmt, repeatStmt,
  forEach, funcDecl, returnStmt, breakStmt, continueStmt, block, exprStmt,
  NodeType,
} from './ast.js';
import {
  parseExpectedExpression, parseExpectRParen, parseExpectRBracket,
  parseUnexpectedTrailing, parseExpectLBrace, parseExpectRBrace,
  parseExpectStatementEnd, parseExpectVarName, parseExpectRakhoEqual,
  parseEqualInCondition, parseExpectBaar, parseExpectLoopVar, parseExpectMein,
  parseExpectFuncName, parseExpectFuncParen, parseExpectParamName,
  parseBadAssignTarget, parseReturnOutsideFunction, parseBreakOutsideLoop,
  parseContinueOutsideLoop,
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
    // How deeply we are nested, so we can reject `wapis` outside a function
    // and `ruko`/`agla` outside a loop. A function resets the loop count,
    // because a loop outside a function does not reach inside it.
    this.functionDepth = 0;
    this.loopDepth = 0;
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

  // Consume a token of `type` and return it, or raise the given error built
  // from the token we actually found.
  expect(type, errorFactory) {
    if (this.check(type)) {
      return this.advance();
    }
    const t = this.peek();
    throw errorFactory(describe(t), t.line, t.column);
  }

  // =========================================================================
  // Statements (step 2)
  // =========================================================================

  // A whole program: statements separated by newlines.
  parseProgram() {
    this.skipNewlines();
    const body = [];
    while (!this.atEnd()) {
      body.push(this.statement());
      this.statementEnd();
    }
    return program(body);
  }

  // A { ... } block. Has its own scope at runtime (Phase 4).
  block() {
    const open = this.expect(T.LBRACE, parseExpectLBrace);
    this.skipNewlines();
    const body = [];
    while (!this.check(T.RBRACE) && !this.atEnd()) {
      body.push(this.statement());
      this.statementEnd();
    }
    this.expect(T.RBRACE, parseExpectRBrace);
    return block(body, open.line, open.column);
  }

  // After a statement, it must be followed by a new line, the end of the
  // file, or a closing } (which the block handles). Anything else means two
  // statements were run together on one line.
  statementEnd() {
    if (this.check(T.NEWLINE)) {
      this.skipNewlines();
      return;
    }
    if (this.atEnd() || this.check(T.RBRACE)) return;
    const t = this.peek();
    throw parseExpectStatementEnd(describe(t), t.line, t.column);
  }

  // Pick the right statement parser from the first token.
  statement() {
    switch (this.peek().type) {
      case T.RAKHO: return this.varDeclStmt();
      case T.LIKHO: return this.printStatement();
      case T.AGAR: return this.ifStatement();
      case T.JAB_TAK: return this.whileStatement();
      case T.DOHRAO: return this.repeatStatement();
      case T.HAR: return this.forEachStatement();
      case T.KAAM: return this.funcDeclStmt();
      case T.WAPIS: return this.returnStatement();
      case T.RUKO: return this.breakStatement();
      case T.AGLA: return this.continueStatement();
      default: return this.assignmentOrExpr();
    }
  }

  // rakho <name> = <value>
  varDeclStmt() {
    const kw = this.advance(); // rakho
    const name = this.expect(T.IDENT, parseExpectVarName);
    this.expect(T.EQUAL, parseExpectRakhoEqual);
    const value = this.expression();
    return varDecl(name.lexeme, value, kw.line, kw.column);
  }

  // likho <args...>  (zero args prints a blank line)
  printStatement() {
    const kw = this.advance(); // likho
    const args = [];
    if (!this.atStatementEdge()) {
      do {
        args.push(this.expression());
      } while (this.match(T.COMMA));
    }
    return printStmt(args, kw.line, kw.column);
  }

  // True when we are at something that ends a statement, so a value cannot
  // begin here (used for likho with no args, and wapis with no value).
  atStatementEdge() {
    return this.check(T.NEWLINE) || this.check(T.RBRACE) || this.atEnd();
  }

  // agar <cond> { } warna agar <cond> { } ... warna { }
  ifStatement() {
    return this.ifFromKeyword(this.advance()); // consume `agar`
  }

  // Parse the part after `agar` (or after `warna agar`, reusing this).
  ifFromKeyword(kw) {
    const condition = this.expression();
    this.rejectEqualInCondition();
    const body = this.block();

    let elseBranch = null;
    // `warna` / `warna agar` may be on the same line as the closing } or on a
    // following line, so look past any newlines, but put them back if there
    // is no else.
    const save = this.pos;
    this.skipNewlines();
    if (this.check(T.WARNA_AGAR)) {
      const wk = this.advance();
      elseBranch = this.ifFromKeyword(wk);
    } else if (this.check(T.WARNA)) {
      this.advance();
      elseBranch = this.block();
    } else {
      this.pos = save; // no else: leave the newline for statementEnd
    }
    return ifStmt(condition, body, elseBranch, kw.line, kw.column);
  }

  // Give a clear error for `agar x = 5` (meant `==`).
  rejectEqualInCondition() {
    if (this.check(T.EQUAL)) {
      const t = this.peek();
      throw parseEqualInCondition(t.line, t.column);
    }
  }

  // jab tak <cond> { }
  whileStatement() {
    const kw = this.advance(); // jab tak
    const condition = this.expression();
    this.rejectEqualInCondition();
    this.loopDepth++;
    const body = this.block();
    this.loopDepth--;
    return whileStmt(condition, body, kw.line, kw.column);
  }

  // dohrao <count> baar { }
  repeatStatement() {
    const kw = this.advance(); // dohrao
    const count = this.expression();
    this.expect(T.BAAR, parseExpectBaar);
    this.loopDepth++;
    const body = this.block();
    this.loopDepth--;
    return repeatStmt(count, body, kw.line, kw.column);
  }

  // har <name> mein <iterable> { }
  forEachStatement() {
    const kw = this.advance(); // har
    const name = this.expect(T.IDENT, parseExpectLoopVar);
    this.expect(T.MEIN, parseExpectMein);
    const iterable = this.expression();
    this.loopDepth++;
    const body = this.block();
    this.loopDepth--;
    return forEach(name.lexeme, iterable, body, kw.line, kw.column);
  }

  // kaam <name>(<params...>) { }
  funcDeclStmt() {
    const kw = this.advance(); // kaam
    const name = this.expect(T.IDENT, parseExpectFuncName);
    this.expect(T.LPAREN, parseExpectFuncParen);
    const params = [];
    if (!this.check(T.RPAREN)) {
      do {
        params.push(this.expect(T.IDENT, parseExpectParamName).lexeme);
      } while (this.match(T.COMMA));
    }
    this.expect(T.RPAREN, parseExpectRParen);

    // Inside a function body: wapis is allowed, and a loop outside does not
    // reach in, so loops must be found again inside.
    const savedLoop = this.loopDepth;
    this.loopDepth = 0;
    this.functionDepth++;
    const body = this.block();
    this.functionDepth--;
    this.loopDepth = savedLoop;

    return funcDecl(name.lexeme, params, body, kw.line, kw.column);
  }

  // wapis [value]
  returnStatement() {
    const kw = this.advance(); // wapis
    if (this.functionDepth === 0) throw parseReturnOutsideFunction(kw.line, kw.column);
    const value = this.atStatementEdge() ? null : this.expression();
    return returnStmt(value, kw.line, kw.column);
  }

  breakStatement() {
    const kw = this.advance(); // ruko
    if (this.loopDepth === 0) throw parseBreakOutsideLoop(kw.line, kw.column);
    return breakStmt(kw.line, kw.column);
  }

  continueStatement() {
    const kw = this.advance(); // agla
    if (this.loopDepth === 0) throw parseContinueOutsideLoop(kw.line, kw.column);
    return continueStmt(kw.line, kw.column);
  }

  // Either an assignment (x = ... / phal[0] = ...) or a bare expression
  // used as a statement (usually a function call).
  assignmentOrExpr() {
    const expr = this.expression();
    if (this.check(T.EQUAL)) {
      const eq = this.advance();
      if (expr.type !== NodeType.Identifier && expr.type !== NodeType.Index) {
        throw parseBadAssignTarget(eq.line, eq.column);
      }
      const value = this.expression();
      return assign(expr, value, expr.line, expr.column);
    }
    return exprStmt(expr, expr.line, expr.column);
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

// Parse a whole program into a Program node. This is what --ast and (from
// Phase 4) the interpreter use.
export function parseProgram(source) {
  return new Parser(tokenize(source)).parseProgram();
}

export { Parser };
