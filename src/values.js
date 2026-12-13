// Helpers for Qalam *values* and the two kinds of callable thing. Kept in
// their own file so both the interpreter and the built-in functions can use
// them without importing each other (which would be a circular import).
//
// How Qalam values map to JavaScript:
//   number  -> JS number        text -> JS string      sach/jhoot -> boolean
//   khali   -> null             list -> JS array       function   -> the classes below
//
// No Node-only APIs here, so this runs in the terminal and the browser.

// A function the user wrote with `kaam`. It remembers the environment it was
// defined in (its closure), which is what lets closures work.
export class QalamFunction {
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

// A built-in function written in JavaScript (lambai, poocho, ...). `fn` is
// async and receives (args, ctx), where ctx = { host, line, column }.
export class NativeFunction {
  constructor(name, arity, fn) {
    this.name = name;
    this.arity = arity;
    this.fn = fn;
  }
}

export function isCallable(value) {
  return value instanceof QalamFunction || value instanceof NativeFunction;
}

// Numbers print tidily (SPEC section 3): whole numbers with no dot, others
// rounded to 12 significant digits with trailing zeros dropped, so
// 0.1 + 0.2 shows as 0.3 instead of 0.30000000000000004.
export function formatNumber(n) {
  if (Number.isInteger(n)) return String(n === 0 ? 0 : n); // avoid "-0"
  return Number(n.toPrecision(12)).toString();
}

// How a value is shown. At the top level text has no quotes; INSIDE a list
// text keeps its quotes so its type is visible.
export function qalamToString(value, insideList = false) {
  if (value === null) return 'khali';
  if (typeof value === 'boolean') return value ? 'sach' : 'jhoot';
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'string') return insideList ? JSON.stringify(value) : value;
  if (Array.isArray(value)) {
    return '[' + value.map((v) => qalamToString(v, true)).join(', ') + ']';
  }
  if (value instanceof QalamFunction || value instanceof NativeFunction) {
    return `<kaam ${value.name}>`;
  }
  return String(value);
}

// A Roman Urdu name for a value's type, for error messages.
export function typeName(value) {
  if (value === null) return 'khali';
  if (typeof value === 'boolean') return 'sach/jhoot';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'text';
  if (Array.isArray(value)) return 'list';
  if (value instanceof QalamFunction || value instanceof NativeFunction) return 'function';
  return 'anjaan';
}

// Qalam equality (for == and !=): same type and same value; lists compare
// item by item. Different types are simply not equal.
export function qalamEquals(a, b) {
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
