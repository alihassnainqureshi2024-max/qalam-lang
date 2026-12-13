// An Environment is one "scope": a place that remembers which names
// (variables) exist right now and what value each one holds.
//
// Scopes nest. The whole program runs in a top (global) environment. Every
// block `{ }` makes a *child* environment whose parent is the scope around
// it. Looking up a name searches the current scope, then its parent, then its
// parent's parent, and so on outward -- so inner code can see outer variables,
// but a variable made inside a block is forgotten when the block ends.
//
// This file uses no Node-only APIs, so it runs in the terminal and the
// browser alike.

// A unique marker meaning "this name does not exist in any reachable scope".
// We return it from get() instead of a real value, because khali (null) is a
// perfectly good value a variable might actually hold.
export const NOT_FOUND = Symbol('qalam:not-found');

export class Environment {
  constructor(parent = null) {
    this.values = new Map();
    this.parent = parent;
  }

  // `rakho`: make a NEW variable in THIS scope. Returns false if a variable
  // of that name was already made in this same scope (re-declaring is an
  // error; the interpreter turns the false into a Roman Urdu message).
  define(name, value) {
    if (this.values.has(name)) return false;
    this.values.set(name, value);
    return true;
  }

  // Read a variable, searching this scope then outward. Returns NOT_FOUND if
  // it exists nowhere.
  get(name) {
    let env = this;
    while (env) {
      if (env.values.has(name)) return env.values.get(name);
      env = env.parent;
    }
    return NOT_FOUND;
  }

  // Change an EXISTING variable (searching outward for where it was made).
  // Returns false if it was never made with rakho anywhere.
  assign(name, value) {
    let env = this;
    while (env) {
      if (env.values.has(name)) {
        env.values.set(name, value);
        return true;
      }
      env = env.parent;
    }
    return false;
  }
}
