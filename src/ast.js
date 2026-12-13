// The shapes of the tree the parser builds (the AST).
//
// AST = Abstract Syntax Tree. After the lexer turns text into a flat list of
// tokens, the parser arranges those tokens into a *tree* that shows how the
// program is structured -- what belongs inside what. For example `2 + 3 * 4`
// becomes a tree where the `*` sits *below* the `+`, which is exactly what
// makes multiplication happen first.
//
// This file (step 1) has only the EXPRESSION nodes -- the pieces that produce
// a value. Statement nodes (agar, jab tak, kaam, ...) arrive in step 2.
//
// Every node has:
//   - a `type` (a string, so we can tell nodes apart),
//   - its `line` and `column` (so errors later can point at the exact spot).

export const NodeType = Object.freeze({
  NumberLiteral: 'NumberLiteral', //   72, 3.5
  StringLiteral: 'StringLiteral', //   "Assalam"
  BooleanLiteral: 'BooleanLiteral', // sach / jhoot
  NullLiteral: 'NullLiteral', //       khali
  Identifier: 'Identifier', //         a name, e.g. marks
  ListLiteral: 'ListLiteral', //       [1, 2, 3]
  Unary: 'Unary', //                   -x  or  nahi x
  Binary: 'Binary', //                 a + b, a == b, a < b, ...
  Logical: 'Logical', //               a aur b, a ya b  (short-circuit)
  Call: 'Call', //                     jama(2, 3)
  Index: 'Index', //                   phal[0]

  // --- Statements (step 2) ---
  Program: 'Program', //       the whole file: a list of statements
  VarDecl: 'VarDecl', //       rakho marks = 72
  Assign: 'Assign', //         marks = 73   or   phal[0] = 73
  Print: 'Print', //           likho "Salam", naam
  If: 'If', //                 agar ... { } warna agar ... { } warna { }
  While: 'While', //           jab tak ... { }
  Repeat: 'Repeat', //         dohrao N baar { }
  ForEach: 'ForEach', //       har x mein list { }
  FuncDecl: 'FuncDecl', //     kaam naam(a, b) { }
  Return: 'Return', //         wapis expr
  Break: 'Break', //           ruko
  Continue: 'Continue', //     agla
  Block: 'Block', //           { ... } a group of statements with its own scope
  ExprStmt: 'ExprStmt', //     an expression used as a statement (e.g. a call)
});

// --- Factory functions ------------------------------------------------------
// We keep the field order tidy (type, then the important bits, then line/col)
// because the --ast debug printer walks these fields in order.

export function numberLiteral(value, line, column) {
  return { type: NodeType.NumberLiteral, value, line, column };
}

export function stringLiteral(value, line, column) {
  return { type: NodeType.StringLiteral, value, line, column };
}

export function booleanLiteral(value, line, column) {
  return { type: NodeType.BooleanLiteral, value, line, column };
}

export function nullLiteral(line, column) {
  return { type: NodeType.NullLiteral, line, column };
}

export function identifier(name, line, column) {
  return { type: NodeType.Identifier, name, line, column };
}

export function listLiteral(elements, line, column) {
  return { type: NodeType.ListLiteral, elements, line, column };
}

// `operator` is the token text, e.g. '-' or 'nahi'.
export function unary(operator, operand, line, column) {
  return { type: NodeType.Unary, operator, operand, line, column };
}

// `operator` is '+', '-', '*', '/', '%', '==', '!=', '<', '>', '<=', '>='.
export function binary(operator, left, right, line, column) {
  return { type: NodeType.Binary, operator, left, right, line, column };
}

// `operator` is 'aur' or 'ya'. Kept separate from Binary because these
// short-circuit (they may skip the right side).
export function logical(operator, left, right, line, column) {
  return { type: NodeType.Logical, operator, left, right, line, column };
}

export function call(callee, args, line, column) {
  return { type: NodeType.Call, callee, args, line, column };
}

export function index(object, indexExpr, line, column) {
  return { type: NodeType.Index, object, index: indexExpr, line, column };
}

// --- Statement factories ----------------------------------------------------

// The whole program: a list of statements.
export function program(body) {
  return { type: NodeType.Program, body, line: 1, column: 1 };
}

// rakho <name> = <value>
export function varDecl(name, value, line, column) {
  return { type: NodeType.VarDecl, name, value, line, column };
}

// <target> = <value>, where target is an Identifier or an Index node.
export function assign(target, value, line, column) {
  return { type: NodeType.Assign, target, value, line, column };
}

// likho <args...>
export function printStmt(args, line, column) {
  return { type: NodeType.Print, args, line, column };
}

// agar <condition> <body> [else]. `elseBranch` is another If node (for
// `warna agar`), a Block (for `warna`), or null. Chaining warna-agar as a
// nested If keeps the tree simple and matches how it reads.
export function ifStmt(condition, body, elseBranch, line, column) {
  return { type: NodeType.If, condition, body, elseBranch, line, column };
}

// jab tak <condition> <body>
export function whileStmt(condition, body, line, column) {
  return { type: NodeType.While, condition, body, line, column };
}

// dohrao <count> baar <body>
export function repeatStmt(count, body, line, column) {
  return { type: NodeType.Repeat, count, body, line, column };
}

// har <name> mein <iterable> <body>
export function forEach(name, iterable, body, line, column) {
  return { type: NodeType.ForEach, name, iterable, body, line, column };
}

// kaam <name>(<params...>) <body>. params is a list of name strings.
export function funcDecl(name, params, body, line, column) {
  return { type: NodeType.FuncDecl, name, params, body, line, column };
}

// wapis [value]. value may be null (return nothing / khali).
export function returnStmt(value, line, column) {
  return { type: NodeType.Return, value, line, column };
}

export function breakStmt(line, column) {
  return { type: NodeType.Break, line, column };
}

export function continueStmt(line, column) {
  return { type: NodeType.Continue, line, column };
}

// { ... } a group of statements. A block has its own scope (Phase 4).
export function block(body, line, column) {
  return { type: NodeType.Block, body, line, column };
}

// An expression standing alone as a statement, e.g. a function call.
export function exprStmt(expression, line, column) {
  return { type: NodeType.ExprStmt, expression, line, column };
}
