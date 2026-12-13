// The interpreter: it WALKS the AST tree the parser built and actually runs
// the program. This style is called a "tree-walking interpreter" -- there is
// no compiling to machine code; we just visit each node and do what it says.
//
// Key design points (see CLAUDE.md):
//  - It is ASYNC. Every run/execute/evaluate returns a Promise. This lets
//    poocho (input, in a later step) pause and wait for the user, the same
//    way in the terminal and in the browser.
//  - All output and input go through a HOST object, never directly to the
//    console, so the same interpreter runs in the terminal and on the website:
//        host.print(text)            -> show one line of output
//        host.input(question)        -> ask the user, returns a Promise<string>
//  - A STEP LIMIT stops runaway/infinite loops with a friendly message.
//
// This file uses no Node-only APIs.
//
// This step runs: expressions, rakho, assignment, likho, agar/warna,
// jab tak, dohrao, and blocks (each with its own scope). Functions, lists'
// built-ins, har...mein, wapis, ruko and agla arrive in the next step.

import { Environment, NOT_FOUND } from './environment.js';
import { NodeType } from './ast.js';
import { parseProgram } from './parser.js';
import {
  runtimeUnknownVar, runtimeAssignUndefined, runtimeRedeclare,
  runtimeDivByZero, runtimeArithNeedsNumbers, runtimeNegNeedsNumber,
  runtimePlusTypes, runtimeNeedBoolean, runtimeIndexNotList,
  runtimeIndexNotWhole, runtimeIndexRange, runtimeRepeatCount,
  runtimeStepLimit, runtimeNotReady, runtimeNotCallable, runtimeArgCount,
  runtimeTooDeep,
} from './errors.js';

const DEFAULT_STEP_LIMIT = 10_000_000;
// How deeply functions may call each other before we stop (so runaway
// recursion gives a friendly message instead of crashing the JS engine).
const DEFAULT_CALL_DEPTH_LIMIT = 1000;

// A function value: what a `kaam` becomes when the program runs. It holds the
// declaration (its parameters and body) and, crucially, the environment it was
// DEFINED in -- that captured environment is what makes closures work.
class QalamFunction {
  constructor(declaration, closure) {
    this.declaration = declaration;
    this.closure = closure;
  }

  get name() {
    return this.declaration.name;
  }

  get arity() {
    return this.declaration.params.length;
  }
}

// Thrown by `wapis` to jump straight back out of the function, carrying the
// return value. It is caught where the function was called. Using an exception
// is the simplest way to unwind out of any nested blocks and loops at once.
class ReturnSignal {
  constructor(value) {
    this.value = value;
  }
}

// --- turning Qalam values into text ----------------------------------------

// Numbers print tidily (SPEC section 3): whole numbers with no dot, others
// rounded to 12 significant digits with trailing zeros dropped, so
// 0.1 + 0.2 shows as 0.3 instead of 0.30000000000000004.
export function formatNumber(n) {
  if (Number.isInteger(n)) return String(n === 0 ? 0 : n); // avoid "-0"
  // toPrecision(12) hides the tiny floating-point error; Number(...).toString()
  // then drops the trailing zeros it leaves behind.
  return Number(n.toPrecision(12)).toString();
}

// How a value is shown. At the top level, text is shown without quotes; but
// INSIDE a list, text keeps its quotes so you can see it is text.
export function qalamToString(value, insideList = false) {
  if (value === null) return 'khali';
  if (typeof value === 'boolean') return value ? 'sach' : 'jhoot';
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'string') return insideList ? JSON.stringify(value) : value;
  if (Array.isArray(value)) {
    return '[' + value.map((v) => qalamToString(v, true)).join(', ') + ']';
  }
  if (value instanceof QalamFunction) return `<kaam ${value.name}>`;
  return String(value);
}

// A Roman Urdu name for a value's type, for error messages.
function typeName(value) {
  if (value === null) return 'khali';
  if (typeof value === 'boolean') return 'sach/jhoot';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'text';
  if (Array.isArray(value)) return 'list';
  if (value instanceof QalamFunction) return 'function';
  return 'anjaan';
}

// Qalam equality (for == and !=): same type and same value; lists compare
// item by item. Different types are simply not equal.
function qalamEquals(a, b) {
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!qalamEquals(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a !== typeof b) return false;
  return a === b;
}

export class Interpreter {
  constructor(host, options = {}) {
    this.host = host;
    this.globals = new Environment();
    this.env = this.globals;
    this.steps = 0;
    this.stepLimit = options.stepLimit ?? DEFAULT_STEP_LIMIT;
    this.callDepth = 0;
    this.callDepthLimit = options.callDepthLimit ?? DEFAULT_CALL_DEPTH_LIMIT;
  }

  // Count one unit of work; stop a program that never ends.
  tick(node) {
    this.steps++;
    if (this.steps > this.stepLimit) throw runtimeStepLimit(node.line, node.column);
  }

  async run(programNode) {
    for (const statement of programNode.body) {
      await this.execute(statement);
    }
  }

  // =========================================================================
  // Statements
  // =========================================================================

  async execute(node) {
    this.tick(node);
    switch (node.type) {
      case NodeType.VarDecl: return this.execVarDecl(node);
      case NodeType.Assign: return this.execAssign(node);
      case NodeType.Print: return this.execPrint(node);
      case NodeType.If: return this.execIf(node);
      case NodeType.While: return this.execWhile(node);
      case NodeType.Repeat: return this.execRepeat(node);
      case NodeType.Block: return this.execBlock(node, new Environment(this.env));
      case NodeType.ExprStmt: { await this.evaluate(node.expression); return undefined; }
      case NodeType.FuncDecl: return this.execFuncDecl(node);
      case NodeType.Return: return this.execReturn(node);

      // Arriving in the next step:
      case NodeType.ForEach: throw runtimeNotReady('har ... mein', node.line, node.column);
      case NodeType.Break: throw runtimeNotReady('ruko', node.line, node.column);
      case NodeType.Continue: throw runtimeNotReady('agla', node.line, node.column);

      default:
        throw new Error(`Interpreter: anjaan statement '${node.type}'`);
    }
  }

  async execVarDecl(node) {
    const value = await this.evaluate(node.value);
    if (!this.env.define(node.name, value)) {
      throw runtimeRedeclare(node.name, node.line, node.column);
    }
  }

  async execAssign(node) {
    const value = await this.evaluate(node.value);
    const target = node.target;
    if (target.type === NodeType.Identifier) {
      if (!this.env.assign(target.name, value)) {
        throw runtimeAssignUndefined(target.name, target.line, target.column);
      }
      return;
    }
    // target is an Index: phal[i] = value
    const list = await this.evaluate(target.object);
    if (!Array.isArray(list)) throw runtimeIndexNotList(typeName(list), target.line, target.column);
    const i = await this.evaluate(target.index);
    if (typeof i !== 'number' || !Number.isInteger(i)) {
      throw runtimeIndexNotWhole(typeName(i), target.line, target.column);
    }
    if (i < 0 || i >= list.length) throw runtimeIndexRange(i, list.length, target.line, target.column);
    list[i] = value;
  }

  async execPrint(node) {
    const parts = [];
    for (const arg of node.args) {
      parts.push(qalamToString(await this.evaluate(arg)));
    }
    await this.host.print(parts.join(' '));
  }

  async execIf(node) {
    const cond = await this.evaluate(node.condition);
    this.requireBoolean(cond, node.condition);
    if (cond) {
      await this.execute(node.body);
    } else if (node.elseBranch) {
      await this.execute(node.elseBranch);
    }
  }

  async execWhile(node) {
    while (true) {
      const cond = await this.evaluate(node.condition);
      this.requireBoolean(cond, node.condition);
      if (!cond) break;
      await this.execute(node.body); // a fresh Block scope each time
    }
  }

  async execRepeat(node) {
    const count = await this.evaluate(node.count);
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      throw runtimeRepeatCount(typeName(count) === 'number' ? count : typeName(count), node.line, node.column);
    }
    for (let k = 0; k < count; k++) {
      await this.execute(node.body);
    }
  }

  execFuncDecl(node) {
    // The function remembers THIS environment (where it is being defined).
    // That captured environment is the closure.
    const fn = new QalamFunction(node, this.env);
    if (!this.env.define(node.name, fn)) {
      throw runtimeRedeclare(node.name, node.line, node.column);
    }
  }

  async execReturn(node) {
    const value = node.value ? await this.evaluate(node.value) : null;
    throw new ReturnSignal(value); // caught back in callFunction
  }

  // Run a block's statements in the given (child) environment, then restore.
  async execBlock(node, environment) {
    const previous = this.env;
    this.env = environment;
    try {
      for (const statement of node.body) {
        await this.execute(statement);
      }
    } finally {
      this.env = previous;
    }
  }

  // =========================================================================
  // Expressions
  // =========================================================================

  async evaluate(node) {
    switch (node.type) {
      case NodeType.NumberLiteral: return node.value;
      case NodeType.StringLiteral: return node.value;
      case NodeType.BooleanLiteral: return node.value;
      case NodeType.NullLiteral: return null;
      case NodeType.Identifier: return this.evalIdentifier(node);
      case NodeType.ListLiteral: return this.evalList(node);
      case NodeType.Index: return this.evalIndex(node);
      case NodeType.Unary: return this.evalUnary(node);
      case NodeType.Binary: return this.evalBinary(node);
      case NodeType.Logical: return this.evalLogical(node);
      case NodeType.Call: return this.evalCall(node);

      default:
        throw new Error(`Interpreter: anjaan expression '${node.type}'`);
    }
  }

  async evalCall(node) {
    const callee = await this.evaluate(node.callee);
    if (!(callee instanceof QalamFunction)) {
      throw runtimeNotCallable(typeName(callee), node.line, node.column);
    }
    const args = [];
    for (const arg of node.args) {
      args.push(await this.evaluate(arg));
    }
    if (args.length !== callee.arity) {
      throw runtimeArgCount(callee.name, callee.arity, args.length, node.line, node.column);
    }
    return this.callFunction(callee, args, node);
  }

  // The heart of a function call:
  //  1. check we are not recursing forever,
  //  2. make a fresh environment whose parent is the function's CLOSURE (not
  //     wherever the call happens) -- this is what gives closures their power,
  //  3. put the argument values into that environment under the parameter names,
  //  4. run the body there; a `wapis` throws a ReturnSignal we catch here.
  async callFunction(fn, args, callNode) {
    if (this.callDepth >= this.callDepthLimit) {
      throw runtimeTooDeep(callNode.line, callNode.column);
    }
    this.callDepth++;

    const env = new Environment(fn.closure);
    const params = fn.declaration.params;
    for (let i = 0; i < params.length; i++) {
      env.define(params[i], args[i]);
    }

    try {
      await this.execBlock(fn.declaration.body, env);
      return null; // reached the end with no wapis -> khali
    } catch (signal) {
      if (signal instanceof ReturnSignal) return signal.value;
      throw signal;
    } finally {
      this.callDepth--;
    }
  }

  evalIdentifier(node) {
    const value = this.env.get(node.name);
    if (value === NOT_FOUND) throw runtimeUnknownVar(node.name, node.line, node.column);
    return value;
  }

  async evalList(node) {
    const items = [];
    for (const element of node.elements) {
      items.push(await this.evaluate(element));
    }
    return items;
  }

  async evalIndex(node) {
    const list = await this.evaluate(node.object);
    if (!Array.isArray(list)) throw runtimeIndexNotList(typeName(list), node.line, node.column);
    const i = await this.evaluate(node.index);
    if (typeof i !== 'number' || !Number.isInteger(i)) {
      throw runtimeIndexNotWhole(typeName(i), node.line, node.column);
    }
    if (i < 0 || i >= list.length) throw runtimeIndexRange(i, list.length, node.line, node.column);
    return list[i];
  }

  async evalUnary(node) {
    const value = await this.evaluate(node.operand);
    if (node.operator === '-') {
      if (typeof value !== 'number') throw runtimeNegNeedsNumber(typeName(value), node.line, node.column);
      return -value;
    }
    // 'nahi'
    if (typeof value !== 'boolean') throw runtimeNeedBoolean(typeName(value), node.line, node.column);
    return !value;
  }

  async evalLogical(node) {
    const left = await this.evaluate(node.left);
    this.requireBoolean(left, node.left);
    // Short-circuit: do not look at the right side unless we must.
    if (node.operator === 'aur' && !left) return false;
    if (node.operator === 'ya' && left) return true;
    const right = await this.evaluate(node.right);
    this.requireBoolean(right, node.right);
    return right;
  }

  async evalBinary(node) {
    const a = await this.evaluate(node.left);
    const b = await this.evaluate(node.right);
    const op = node.operator;

    if (op === '==') return qalamEquals(a, b);
    if (op === '!=') return !qalamEquals(a, b);

    if (op === '+') {
      if (typeof a === 'number' && typeof b === 'number') return a + b;
      if (typeof a === 'string' && typeof b === 'string') return a + b;
      throw runtimePlusTypes(node.line, node.column);
    }

    // The rest need two numbers.
    if (typeof a !== 'number' || typeof b !== 'number') {
      throw runtimeArithNeedsNumbers(op, node.line, node.column);
    }
    switch (op) {
      case '-': return a - b;
      case '*': return a * b;
      case '/': if (b === 0) throw runtimeDivByZero(node.line, node.column); return a / b;
      case '%': if (b === 0) throw runtimeDivByZero(node.line, node.column); return a % b;
      case '<': return a < b;
      case '>': return a > b;
      case '<=': return a <= b;
      case '>=': return a >= b;
      default: throw new Error(`Interpreter: anjaan operator '${op}'`);
    }
  }

  // Conditions and aur/ya/nahi operands must be real booleans (SPEC decision 7).
  requireBoolean(value, node) {
    if (typeof value !== 'boolean') {
      throw runtimeNeedBoolean(typeName(value), node.line, node.column);
    }
  }
}

// Convenience used by the CLI and the tests: parse source and run it.
export async function run(source, host, options = {}) {
  const programNode = parseProgram(source);
  const interpreter = new Interpreter(host, options);
  await interpreter.run(programNode);
  return interpreter;
}
