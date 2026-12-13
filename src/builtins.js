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
import { COLOURS } from './graphics.js';
import {
  runtimeLambaiType, runtimeAdadBad, runtimeAdadType,
  runtimeKoiBhiType, runtimeKoiBhiOrder, runtimeJodoType,
  runtimeDrawNeedsNumber, runtimeRangNeedsText, runtimeUnknownColour,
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

// --- drawing (Qalam graphics) ------------------------------------------------
// These send a command to the outside world through ctx.host.draw. The
// playground animates it on a canvas; the terminal just shows a friendly note
// that drawing only works on the website. If a host has no drawing at all
// (e.g. a tiny test host), the command is quietly ignored.

function sendDraw(ctx, cmd) {
  if (ctx.host && typeof ctx.host.draw === 'function') ctx.host.draw(cmd);
}

function needNumber(name, value, ctx) {
  if (typeof value !== 'number') {
    throw runtimeDrawNeedsNumber(name, typeName(value), ctx.line, ctx.column);
  }
}

// aage(n): move the pen forward n steps (drawing a line if the pen is down).
const aage = new NativeFunction('aage', 1, async ([n], ctx) => {
  needNumber('aage', n, ctx);
  sendDraw(ctx, { op: 'forward', dist: n });
  return null;
});

// peeche(n): move the pen backward n steps.
const peeche = new NativeFunction('peeche', 1, async ([n], ctx) => {
  needNumber('peeche', n, ctx);
  sendDraw(ctx, { op: 'forward', dist: -n });
  return null;
});

// dayen(d): turn the pen d degrees to the right (clockwise).
const dayen = new NativeFunction('dayen', 1, async ([d], ctx) => {
  needNumber('dayen', d, ctx);
  sendDraw(ctx, { op: 'turn', deg: d });
  return null;
});

// bayen(d): turn the pen d degrees to the left (anti-clockwise).
const bayen = new NativeFunction('bayen', 1, async ([d], ctx) => {
  needNumber('bayen', d, ctx);
  sendDraw(ctx, { op: 'turn', deg: -d });
  return null;
});

// rang(naam): set the pen colour, by its Roman Urdu name (e.g. "laal").
const rang = new NativeFunction('rang', 1, async ([name], ctx) => {
  if (typeof name !== 'string') throw runtimeRangNeedsText(typeName(name), ctx.line, ctx.column);
  const key = name.trim().toLowerCase();
  const colour = COLOURS[key];
  if (!colour) throw runtimeUnknownColour(name, ctx.line, ctx.column);
  sendDraw(ctx, { op: 'color', value: colour, name: key });
  return null;
});

// qalam_upar(): lift the pen -- moving no longer draws.
const qalam_upar = new NativeFunction('qalam_upar', 0, async (_args, ctx) => {
  sendDraw(ctx, { op: 'penup' });
  return null;
});

// qalam_neeche(): put the pen down -- moving draws again.
const qalam_neeche = new NativeFunction('qalam_neeche', 0, async (_args, ctx) => {
  sendDraw(ctx, { op: 'pendown' });
  return null;
});

// saaf(): clear the drawing and send the pen back to the middle.
const saaf = new NativeFunction('saaf', 0, async (_args, ctx) => {
  sendDraw(ctx, { op: 'clear' });
  return null;
});

const BUILTINS = [
  lambai, poocho, adad, lafz, koi_bhi, jodo,
  aage, peeche, dayen, bayen, rang, qalam_upar, qalam_neeche, saaf,
];

// Put every built-in into the given environment under its name.
export function installBuiltins(env) {
  for (const fn of BUILTINS) {
    env.define(fn.name, fn);
  }
}
