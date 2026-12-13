// The built-in functions of Qalam (SPEC.md section 9). These are written in
// JavaScript but, to a Qalam program, they look and are called exactly like
// functions the user wrote with `kaam`.
//
// Each built-in is async and receives:
//   args : the already-evaluated argument values (a JS array)
//   ctx  : { host, line, column } -- host for input/output, and the call's
//          line/column so any error points at the right spot.
//
// No Node-only APIs here; input/output go through ctx.host.

import { NativeFunction, qalamToString, typeName } from './values.js';
import {
  runtimeLambaiType, runtimeAdadBad, runtimeAdadType,
  runtimeKoiBhiType, runtimeKoiBhiOrder, runtimeJodoType,
} from './errors.js';

// lambai(x): the length of a text or a list.
const lambai = new NativeFunction('lambai', 1, async ([x], ctx) => {
  if (typeof x === 'string' || Array.isArray(x)) return x.length;
  throw runtimeLambaiType(typeName(x), ctx.line, ctx.column);
});

// poocho(sawal): show the question, wait for one typed line, return it as text.
const poocho = new NativeFunction('poocho', 1, async ([sawal], ctx) => {
  const question = qalamToString(sawal);
  const answer = await ctx.host.input(question);
  return String(answer ?? '');
});

// adad(x): turn text (or a number) into a number.
const adad = new NativeFunction('adad', 1, async ([x], ctx) => {
  if (typeof x === 'number') return x;
  if (typeof x !== 'string') throw runtimeAdadType(typeName(x), ctx.line, ctx.column);
  const trimmed = x.trim();
  const n = Number(trimmed);
  if (trimmed === '' || Number.isNaN(n)) throw runtimeAdadBad(x, ctx.line, ctx.column);
  return n;
});

// lafz(x): turn any value into text (its printed form).
const lafz = new NativeFunction('lafz', 1, async ([x]) => qalamToString(x));

// koi_bhi(a, b): a random whole number from a to b, both ends included.
const koi_bhi = new NativeFunction('koi_bhi', 2, async ([a, b], ctx) => {
  const whole = (v) => typeof v === 'number' && Number.isInteger(v);
  if (!whole(a) || !whole(b)) {
    // Name the offending value (e.g. "2.5" or a type like "text").
    const bad = whole(a) ? b : a;
    const shown = typeof bad === 'number' ? qalamToString(bad) : typeName(bad);
    throw runtimeKoiBhiType(shown, ctx.line, ctx.column);
  }
  if (a > b) throw runtimeKoiBhiOrder(a, b, ctx.line, ctx.column);
  return Math.floor(Math.random() * (b - a + 1)) + a;
});

// jodo(list, x): add x to the end of list (changing it), return the list.
const jodo = new NativeFunction('jodo', 2, async ([list, x], ctx) => {
  if (!Array.isArray(list)) throw runtimeJodoType(typeName(list), ctx.line, ctx.column);
  list.push(x);
  return list;
});

const BUILTINS = [lambai, poocho, adad, lafz, koi_bhi, jodo];

// Put every built-in into the given environment under its name.
export function installBuiltins(env) {
  for (const fn of BUILTINS) {
    env.define(fn.name, fn);
  }
}
