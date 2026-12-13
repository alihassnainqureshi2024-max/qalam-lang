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
// It runs every Qalam feature: expressions and lists, rakho/assignment,
// likho, agar/warna, the loops (jab tak, dohrao, har...mein) with ruko/agla,
// functions (kaam/wapis) with recursion and closures, and the built-ins.

import { Environment, NOT_FOUND } from './environment.js';
import { NodeType } from './ast.js';
import { parseProgram } from './parser.js';
import {
  QalamFunction, NativeFunction, isCallable,
  qalamToString, typeName, qalamEquals,
} from './values.js';
import { installBuiltins } from './builtins.js';
import {
  runtimeUnknownVar, runtimeAssignUndefined, runtimeRedeclare,
  runtimeDivByZero, runtimeArithNeedsNumbers, runtimeNegNeedsNumber,
  runtimePlusTypes, runtimeNeedBoolean, runtimeIndexNotList,
  runtimeIndexNotWhole, runtimeIndexRange, runtimeRepeatCount,
  runtimeStepLimit, runtimeNotCallable, runtimeArgCount, runtimeTooDeep,
  runtimeForEachNotList,
} from './errors.js';

const DEFAULT_STEP_LIMIT = 10_000_000;
// How deeply functions may call each other before we stop (so runaway
// recursion gives a friendly message instead of crashing the JS engine).
const DEFAULT_CALL_DEPTH_LIMIT = 1000;

// These three are thrown to jump out of normal flow, then caught at the right
// place: ReturnSignal by a function call, Break/Continue by the nearest loop.
// Using exceptions is the simplest way to unwind out of nested blocks at once.
class ReturnSignal {
  constructor(value) {
    this.value = value;
  }
}
class BreakSignal {}
class ContinueSignal {}

export class Interpreter {
  constructor(host, options = {}) {
    this.host = host;
    // Built-ins live in their own scope that sits just outside the globals, so
    // a program can still make a variable that shadows a built-in name.
    this.builtinScope = new Environment();
    installBuiltins(this.builtinScope);
    this.globals = new Environment(this.builtinScope);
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
      case NodeType.ForEach: return this.execForEach(node);
      case NodeType.FuncDecl: return this.execFuncDecl(node);
      case NodeType.Return: return this.execReturn(node);
      case NodeType.Break: throw new BreakSignal();
      case NodeType.Continue: throw new ContinueSignal();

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

  // Run one turn of a loop body. Returns 'break' if ruko fired, otherwise
  // 'continue' (agla, or a normal finish -- both just move to the next turn).
  // Any other signal (wapis) is rethrown so it can leave the loop.
  async runLoopBody(bodyFn) {
    try {
      await bodyFn();
      return 'continue';
    } catch (signal) {
      if (signal instanceof BreakSignal) return 'break';
      if (signal instanceof ContinueSignal) return 'continue';
      throw signal;
    }
  }

  async execWhile(node) {
    while (true) {
      const cond = await this.evaluate(node.condition);
      this.requireBoolean(cond, node.condition);
      if (!cond) break;
      const how = await this.runLoopBody(() => this.execute(node.body)); // fresh scope each time
      if (how === 'break') break;
    }
  }

  async execRepeat(node) {
    const count = await this.evaluate(node.count);
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      throw runtimeRepeatCount(typeName(count) === 'number' ? count : typeName(count), node.line, node.column);
    }
    for (let k = 0; k < count; k++) {
      const how = await this.runLoopBody(() => this.execute(node.body));
      if (how === 'break') break;
    }
  }

  async execForEach(node) {
    const list = await this.evaluate(node.iterable);
    if (!Array.isArray(list)) throw runtimeForEachNotList(typeName(list), node.line, node.column);
    // Iterate over a snapshot of the current items, so changing the list
    // inside the loop does not disturb the loop's own counting.
    const items = list.slice();
    for (const item of items) {
      this.tick(node);
      // Each turn gets a fresh scope holding the loop variable.
      const loopEnv = new Environment(this.env);
      loopEnv.define(node.name, item);
      const how = await this.runLoopBody(() => this.execBlock(node.body, loopEnv));
      if (how === 'break') break;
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
    if (!isCallable(callee)) {
      throw runtimeNotCallable(typeName(callee), node.line, node.column);
    }
    const args = [];
    for (const arg of node.args) {
      args.push(await this.evaluate(arg));
    }
    if (args.length !== callee.arity) {
      throw runtimeArgCount(callee.name, callee.arity, args.length, node.line, node.column);
    }
    if (callee instanceof NativeFunction) {
      // A built-in: run it with the host and this call's position.
      return callee.fn(args, { host: this.host, line: node.line, column: node.column });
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
