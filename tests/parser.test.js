import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseExpression } from '../src/parser.js';
import { NodeType } from '../src/ast.js';
import { QalamError } from '../src/errors.js';

// A tiny arithmetic evaluator, just for the tests. It understands numbers,
// unary minus and the five maths operators. We use it to CHECK that the parse
// tree has the right shape by confirming it computes the right answer -- an
// easy, readable way to test precedence and left-to-right order.
function evalArith(node) {
  switch (node.type) {
    case NodeType.NumberLiteral:
      return node.value;
    case NodeType.Unary:
      if (node.operator === '-') return -evalArith(node.operand);
      throw new Error(`test evaluator: unexpected unary ${node.operator}`);
    case NodeType.Binary: {
      const a = evalArith(node.left);
      const b = evalArith(node.right);
      switch (node.operator) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return a / b;
        case '%': return a % b;
        default: throw new Error(`test evaluator: unexpected op ${node.operator}`);
      }
    }
    default:
      throw new Error(`test evaluator: unexpected node ${node.type}`);
  }
}

const value = (src) => evalArith(parseExpression(src));

// --- precedence -------------------------------------------------------------

test('precedence: * and / happen before + and -', () => {
  assert.equal(value('2 + 3 * 4'), 14); // not 20
  assert.equal(value('2 * 3 + 4'), 10); // not 14
  assert.equal(value('20 - 2 * 5'), 10); // not 90
});

test('precedence: brackets override it', () => {
  assert.equal(value('(2 + 3) * 4'), 20);
  assert.equal(value('2 * (3 + 4)'), 14);
});

test('left to right: same-level operators fold from the left', () => {
  assert.equal(value('10 - 3 - 2'), 5); // (10 - 3) - 2, not 10 - (3 - 2) = 9
  assert.equal(value('100 / 10 / 2'), 5); // (100 / 10) / 2, not 100 / (10 / 2) = 20
  assert.equal(value('1 - 2 + 3'), 2);
});

test('unary minus: binds tighter than +/-, and can stack', () => {
  assert.equal(value('-5 + 2'), -3);
  assert.equal(value('-(2 + 3)'), -5);
  assert.equal(value('- - 5'), 5);
  assert.equal(value('3 * -2'), -6);
});

// --- structure of the other operators ---------------------------------------

test('nahi binds looser than comparison: nahi a == b is nahi (a == b)', () => {
  const ast = parseExpression('nahi 1 == 2');
  assert.equal(ast.type, NodeType.Unary);
  assert.equal(ast.operator, 'nahi');
  assert.equal(ast.operand.type, NodeType.Binary);
  assert.equal(ast.operand.operator, '==');
});

test('aur binds tighter than ya: a ya b aur c is a ya (b aur c)', () => {
  const ast = parseExpression('a ya b aur c');
  assert.equal(ast.type, NodeType.Logical);
  assert.equal(ast.operator, 'ya');
  assert.equal(ast.right.type, NodeType.Logical);
  assert.equal(ast.right.operator, 'aur');
});

test('comparison sits below equality: a < b == sach', () => {
  const ast = parseExpression('a < b == sach');
  // Top is ==, its left is the < comparison.
  assert.equal(ast.type, NodeType.Binary);
  assert.equal(ast.operator, '==');
  assert.equal(ast.left.type, NodeType.Binary);
  assert.equal(ast.left.operator, '<');
  assert.equal(ast.right.type, NodeType.BooleanLiteral);
  assert.equal(ast.right.value, true);
});

// --- literals ---------------------------------------------------------------

test('literals: number, text, sach/jhoot, khali, name', () => {
  assert.equal(parseExpression('72').type, NodeType.NumberLiteral);
  const s = parseExpression('"hi"');
  assert.equal(s.type, NodeType.StringLiteral);
  assert.equal(s.value, 'hi');
  assert.equal(parseExpression('sach').value, true);
  assert.equal(parseExpression('jhoot').value, false);
  assert.equal(parseExpression('khali').type, NodeType.NullLiteral);
  const id = parseExpression('marks');
  assert.equal(id.type, NodeType.Identifier);
  assert.equal(id.name, 'marks');
});

// --- calls ------------------------------------------------------------------

test('calls: arguments, no arguments, and nesting', () => {
  const c = parseExpression('jama(2, 3)');
  assert.equal(c.type, NodeType.Call);
  assert.equal(c.callee.name, 'jama');
  assert.equal(c.args.length, 2);

  assert.equal(parseExpression('poocho()').args.length, 0);

  const nested = parseExpression('lafz(jama(1, 2))');
  assert.equal(nested.type, NodeType.Call);
  assert.equal(nested.args[0].type, NodeType.Call);
});

// --- indexing ---------------------------------------------------------------

test('indexing: single, chained, and after a call', () => {
  const ix = parseExpression('phal[0]');
  assert.equal(ix.type, NodeType.Index);
  assert.equal(ix.object.name, 'phal');
  assert.equal(ix.index.value, 0);

  const chained = parseExpression('grid[1][2]');
  assert.equal(chained.type, NodeType.Index);
  assert.equal(chained.object.type, NodeType.Index); // grid[1] first

  const afterCall = parseExpression('banao()[0]');
  assert.equal(afterCall.type, NodeType.Index);
  assert.equal(afterCall.object.type, NodeType.Call);
});

// --- lists ------------------------------------------------------------------

test('lists: items, empty, mixed types, and nesting', () => {
  const l = parseExpression('[1, 2, 3]');
  assert.equal(l.type, NodeType.ListLiteral);
  assert.equal(l.elements.length, 3);

  assert.equal(parseExpression('[]').elements.length, 0);

  const mixed = parseExpression('[1, "do", sach]');
  assert.deepEqual(
    mixed.elements.map((e) => e.type),
    [NodeType.NumberLiteral, NodeType.StringLiteral, NodeType.BooleanLiteral],
  );

  const nested = parseExpression('[[1], [2, 3]]');
  assert.equal(nested.elements[0].type, NodeType.ListLiteral);
  assert.equal(nested.elements[1].elements.length, 2);
});

// --- parse errors -----------------------------------------------------------

test('error: a bracket that is never closed', () => {
  assert.throws(
    () => parseExpression('(1 + 2'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.equal(err.stage, 'parser');
      assert.equal(err.line, 1);
      assert.match(err.message, /Bracket band nahi hua/);
      return true;
    },
  );
});

test('error: a list that is never closed', () => {
  assert.throws(
    () => parseExpression('[1, 2'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.match(err.message, /List band nahi hui/);
      return true;
    },
  );
});

test('error: a missing value (expression) after an operator', () => {
  assert.throws(
    () => parseExpression('1 +'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.match(err.message, /value .* honi chahiye/);
      return true;
    },
  );
});

test('error: starting with an operator', () => {
  assert.throws(() => parseExpression('* 3'), QalamError);
});

test('error: leftover junk after a complete expression', () => {
  assert.throws(
    () => parseExpression('1 2'),
    (err) => {
      assert.ok(err instanceof QalamError);
      assert.match(err.message, /fuzool cheez/);
      return true;
    },
  );
});

test('error: an empty input needs an expression', () => {
  assert.throws(() => parseExpression('   '), QalamError);
});
