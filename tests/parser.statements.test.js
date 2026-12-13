import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseProgram } from '../src/parser.js';
import { NodeType } from '../src/ast.js';
import { QalamError } from '../src/errors.js';

// Parse a program and return its list of top-level statements.
function stmts(src) {
  const ast = parseProgram(src);
  assert.equal(ast.type, NodeType.Program);
  return ast.body;
}

// Parse a program expected to hold exactly one top-level statement, and
// return it.
function one(src) {
  const body = stmts(src);
  assert.equal(body.length, 1, `expected one statement, got ${body.length}`);
  return body[0];
}

// --- each statement type ----------------------------------------------------

test('rakho: a variable declaration', () => {
  const s = one('rakho marks = 72');
  assert.equal(s.type, NodeType.VarDecl);
  assert.equal(s.name, 'marks');
  assert.equal(s.value.type, NodeType.NumberLiteral);
  assert.equal(s.value.value, 72);
});

test('assignment: to a name and to a list element', () => {
  const a = one('marks = 73');
  assert.equal(a.type, NodeType.Assign);
  assert.equal(a.target.type, NodeType.Identifier);

  const b = one('phal[0] = "seb"');
  assert.equal(b.type, NodeType.Assign);
  assert.equal(b.target.type, NodeType.Index);
});

test('likho: with several values, and with none', () => {
  const p = one('likho "Marks:", marks');
  assert.equal(p.type, NodeType.Print);
  assert.equal(p.args.length, 2);

  const empty = one('likho');
  assert.equal(empty.type, NodeType.Print);
  assert.equal(empty.args.length, 0);
});

test('a bare call is an expression statement', () => {
  const s = one('salam("Ayesha")');
  assert.equal(s.type, NodeType.ExprStmt);
  assert.equal(s.expression.type, NodeType.Call);
});

test('agar: if, if/else, and if/else-if/else chains', () => {
  const justIf = one('agar x { likho 1 }');
  assert.equal(justIf.type, NodeType.If);
  assert.equal(justIf.body.type, NodeType.Block);
  assert.equal(justIf.elseBranch, null);

  const ifElse = one('agar x { likho 1 } warna { likho 2 }');
  assert.equal(ifElse.elseBranch.type, NodeType.Block);

  // warna agar becomes a nested If in the else.
  const chain = one('agar x { likho 1 } warna agar y { likho 2 } warna { likho 3 }');
  assert.equal(chain.elseBranch.type, NodeType.If);
  assert.equal(chain.elseBranch.elseBranch.type, NodeType.Block);
});

test('agar: warna on the next line (not only same line as }) still attaches', () => {
  const s = one('agar x {\n  likho 1\n}\nwarna {\n  likho 2\n}');
  assert.equal(s.type, NodeType.If);
  assert.equal(s.elseBranch.type, NodeType.Block);
});

test('jab tak: a while loop', () => {
  const s = one('jab tak i <= 5 { i = i + 1 }');
  assert.equal(s.type, NodeType.While);
  assert.equal(s.condition.type, NodeType.Binary);
  assert.equal(s.body.type, NodeType.Block);
});

test('dohrao ... baar: a repeat loop', () => {
  const s = one('dohrao 3 baar { likho "Pakistan" }');
  assert.equal(s.type, NodeType.Repeat);
  assert.equal(s.count.value, 3);
});

test('har ... mein: a for-each loop', () => {
  const s = one('har phal mein phal_list { likho phal }');
  assert.equal(s.type, NodeType.ForEach);
  assert.equal(s.name, 'phal');
  assert.equal(s.iterable.type, NodeType.Identifier);
});

test('kaam: a function with parameters and a body', () => {
  const s = one('kaam jama(a, b) { wapis a + b }');
  assert.equal(s.type, NodeType.FuncDecl);
  assert.equal(s.name, 'jama');
  assert.deepEqual(s.params, ['a', 'b']);
  assert.equal(s.body.body[0].type, NodeType.Return);
});

test('kaam: no parameters is allowed', () => {
  const s = one('kaam ab() { likho "hi" }');
  assert.deepEqual(s.params, []);
});

test('wapis: with a value and with nothing', () => {
  const withVal = one('kaam f() { wapis 1 }').body.body[0];
  assert.equal(withVal.type, NodeType.Return);
  assert.equal(withVal.value.value, 1);

  const bare = one('kaam f() { wapis }').body.body[0];
  assert.equal(bare.type, NodeType.Return);
  assert.equal(bare.value, null);
});

test('ruko and agla inside a loop', () => {
  const body = one('jab tak sach { ruko }').body.body;
  assert.equal(body[0].type, NodeType.Break);

  const body2 = one('har x mein xs { agla }').body.body;
  assert.equal(body2[0].type, NodeType.Continue);
});

test('a program can hold many statements across lines', () => {
  const body = stmts('rakho i = 1\nlikho i\ni = i + 1\n');
  assert.deepEqual(body.map((s) => s.type), [
    NodeType.VarDecl, NodeType.Print, NodeType.Assign,
  ]);
});

// --- new parse errors -------------------------------------------------------

function throwsMatching(src, re) {
  assert.throws(
    () => parseProgram(src),
    (err) => {
      assert.ok(err instanceof QalamError, 'should be a QalamError');
      assert.equal(err.stage, 'parser');
      assert.match(err.message, re);
      return true;
    },
  );
}

test('error: a missing { after a condition', () => {
  throwsMatching('agar x likho 1', /'\{' chahiye/);
});

test('error: a block that is never closed (missing })', () => {
  throwsMatching('agar x {\n  likho 1\n', /'\}' ki zaroorat/);
});

test('error: = instead of == in a condition', () => {
  throwsMatching('agar x = 5 { likho 1 }', /'=='/);
});

test('error: wapis outside a function', () => {
  throwsMatching('wapis 5', /wapis.*function.*ke andar/);
});

test('error: ruko outside a loop', () => {
  throwsMatching('ruko', /ruko.*loop ke andar/);
});

test('error: agla outside a loop', () => {
  throwsMatching('agla', /agla.*loop ke andar/);
});

test('error: ruko inside a function but outside a loop (loop does not reach in)', () => {
  // The outer loop must not make `ruko` legal inside a nested function.
  throwsMatching('jab tak sach { kaam f() { ruko } }', /ruko.*loop ke andar/);
});

test('error: dohrao without baar', () => {
  throwsMatching('dohrao 3 { likho 1 }', /'baar' chahiye/);
});

test('error: har without mein', () => {
  throwsMatching('har x xs { likho x }', /'mein' chahiye/);
});

test('error: rakho without a name', () => {
  throwsMatching('rakho = 5', /rakho ke baad ek naam/);
});

test('error: assigning to something that is not a name', () => {
  throwsMatching('2 = 3', /variable ya list-khaane/);
});

test('error: two statements on one line', () => {
  throwsMatching('likho 1 likho 2', /ek hi hukm/);
});
