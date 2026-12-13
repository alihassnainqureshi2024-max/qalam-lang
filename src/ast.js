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
