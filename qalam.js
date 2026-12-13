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
import process from 'node:process';

import { tokenize } from './src/lexer.js';
import { parseExpression } from './src/parser.js';
import { formatError } from './src/errors.js';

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

function printAst(node, indent = 0) {
  const pad = '  '.repeat(indent);

  // Header line: the node type and its inline values. `value` is quoted (so a
  // text "72" is clearly not the number 72); operator/name are shown raw.
  let header = node.type;
  for (const f of INLINE_FIELDS) {
    if (f in node) header += ` ${f === 'value' ? showValue(node[f]) : node[f]}`;
  }
  console.log(pad + header);

  // Child fields (everything that is a node or a list of nodes).
  for (const [key, value] of Object.entries(node)) {
    if (SKIP_FIELDS.has(key) || INLINE_FIELDS.includes(key)) continue;
    if (Array.isArray(value)) {
      console.log(`${pad}  ${key}:${value.length === 0 ? ' (khali)' : ''}`);
      for (const el of value) printAst(el, indent + 2);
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

function main() {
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
      console.error(formatError(err));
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
      const ast = parseExpression(source);
      printAst(ast);
    } catch (err) {
      console.error(formatError(err));
      process.exit(1);
    }
    return;
  }

  // A bare filename: running programs comes in Phase 4.
  if (!args[0].startsWith('--')) {
    console.error('Program chalaana abhi tayyar nahi (Phase 4). Filhaal: node qalam.js --tokens ' + args[0]);
    process.exit(1);
  }

  console.error(`Yeh command samajh nahi aayi: ${args[0]}`);
  usage();
  process.exit(1);
}

main();
