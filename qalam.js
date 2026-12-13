#!/usr/bin/env node
// The Qalam command-line tool.
//
// This is the ONLY file allowed to use Node-only features (reading files,
// process arguments, exiting). Everything in src/ stays plain JavaScript so
// the same code can also run in the browser playground later.
//
// Usage:
//   node qalam.js --tokens program.qalam   # show the token list (debug)
//   node qalam.js --ast program.qalam      # show the AST tree (debug)
//   node qalam.js program.qalam            # run the program (from Phase 4)

import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import process from 'node:process';

import { tokenize } from './src/lexer.js';
import { parseProgram } from './src/parser.js';
import { run } from './src/interpreter.js';
import { formatError } from './src/errors.js';

// The terminal's host: how a running program talks to the outside world here.
// The website (Phase 6) will provide its own host with the same shape.
//
// For input we listen to readline's 'line' event and keep a small queue, so
// that several poocho calls each get the next typed/piped line in order.
// (Calling rl.question repeatedly misbehaves when input is piped in at once.)
function makeTerminalHost() {
  let rl = null;
  const ready = []; // lines received but not yet asked for
  const waiting = []; // resolvers for poocho calls waiting on a line
  let closed = false;
  let drawNoticeShown = false; // show the "drawing is playground-only" note once

  function ensure() {
    if (rl) return;
    rl = createInterface({ input: process.stdin });
    rl.on('line', (line) => {
      if (waiting.length) waiting.shift()(line);
      else ready.push(line);
    });
    rl.on('close', () => {
      closed = true;
      while (waiting.length) waiting.shift()(''); // no more input: give ''
    });
  }

  return {
    print(text) {
      console.log(text);
    },
    input(question) {
      ensure();
      if (question) process.stdout.write(question);
      if (ready.length) return Promise.resolve(ready.shift());
      if (closed) return Promise.resolve('');
      return new Promise((resolve) => waiting.push(resolve));
    },
    // Drawing (aage, peeche, rang, ...) only works in the playground website,
    // where there is a canvas to draw on. In the terminal we say so once and
    // then quietly ignore the drawing commands, so the rest of the program
    // still runs.
    draw() {
      if (!drawNoticeShown) {
        drawNoticeShown = true;
        console.log('(Note: drawing sirf playground website par chalti hai. Terminal mein aage/peeche/rang waghaira kuch nahi karte.)');
      }
    },
    close() {
      if (rl) {
        rl.close();
        rl = null;
      }
    },
  };
}

function usage() {
  console.log('Istemaal:');
  console.log('  node qalam.js --tokens program.qalam   # tokens dikhaao (debug)');
  console.log('  node qalam.js --ast program.qalam      # AST tree dikhaao (debug)');
  console.log('  node qalam.js program.qalam            # program chalaao (Phase 4 se)');
}

// Print the token list in a neat, aligned table.
function printTokens(tokens) {
  for (const t of tokens) {
    const where = `${t.line}:${t.column}`.padEnd(7);
    const type = t.type.padEnd(15);
    let text = t.lexeme;
    if (t.value !== undefined) text += `   = ${JSON.stringify(t.value)}`;
    console.log(`${where}${type}${text}`);
  }
}

// Print an AST node as an indented tree. This is generic: it shows the node's
// type plus its simple values (operator/name/value) on one line, then recurses
// into any child node or list of nodes. It will keep working for the statement
// nodes added in step 2.
const INLINE_FIELDS = ['operator', 'name', 'value'];
const SKIP_FIELDS = new Set(['type', 'line', 'column']);

function isNode(x) {
  return x !== null && typeof x === 'object' && typeof x.type === 'string';
}

function showValue(v) {
  return typeof v === 'string' ? JSON.stringify(v) : String(v);
}

// A plain scalar (number, text, boolean) can go on the header line. Child
// nodes and lists (which are objects) cannot -- they are printed below.
function isScalar(v) {
  return typeof v !== 'object'; // excludes objects, arrays and null
}

function printAst(node, indent = 0) {
  const pad = '  '.repeat(indent);

  // Header line: the node type and its scalar inline values. `value` is quoted
  // (so a text "72" is clearly not the number 72); operator/name are raw.
  let header = node.type;
  for (const f of INLINE_FIELDS) {
    if (f in node && isScalar(node[f])) header += ` ${f === 'value' ? showValue(node[f]) : node[f]}`;
  }
  console.log(pad + header);

  // Child fields (everything that is a node or a list of nodes).
  for (const [key, value] of Object.entries(node)) {
    if (SKIP_FIELDS.has(key)) continue;
    if (INLINE_FIELDS.includes(key) && isScalar(value)) continue; // already on the header
    if (value === null || value === undefined) {
      continue; // e.g. an If with no else, or wapis with no value
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        console.log(`${pad}  ${key}: (khali)`);
      } else if (isNode(value[0])) {
        console.log(`${pad}  ${key}:`);
        for (const el of value) printAst(el, indent + 2);
      } else {
        // A list of plain values, e.g. function parameter names.
        console.log(`${pad}  ${key} = [${value.map(showValue).join(', ')}]`);
      }
    } else if (isNode(value)) {
      console.log(`${pad}  ${key}:`);
      printAst(value, indent + 2);
    } else {
      console.log(`${pad}  ${key} = ${showValue(value)}`);
    }
  }
}

function readSource(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    console.error(`File nahi mili: ${path}`);
    process.exit(1);
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    usage();
    return;
  }

  if (args[0] === '--tokens') {
    const path = args[1];
    if (!path) {
      console.error('Kis file ke tokens? Jaise: node qalam.js --tokens examples/01_salam.qalam');
      process.exit(1);
    }
    const source = readSource(path);
    try {
      const tokens = tokenize(source);
      printTokens(tokens);
    } catch (err) {
      console.error(formatError(err, source));
      process.exit(1);
    }
    return;
  }

  if (args[0] === '--ast') {
    const path = args[1];
    if (!path) {
      console.error('Kis file ka AST? Jaise: node qalam.js --ast examples/expr.qalam');
      process.exit(1);
    }
    const source = readSource(path);
    try {
      const ast = parseProgram(source);
      printAst(ast);
    } catch (err) {
      console.error(formatError(err, source));
      process.exit(1);
    }
    return;
  }

  // A bare filename: run the program.
  if (!args[0].startsWith('--')) {
    const source = readSource(args[0]);
    const host = makeTerminalHost();
    try {
      await run(source, host);
    } catch (err) {
      console.error(formatError(err, source));
      process.exitCode = 1;
    } finally {
      host.close();
    }
    return;
  }

  console.error(`Yeh command samajh nahi aayi: ${args[0]}`);
  usage();
  process.exit(1);
}

main();
