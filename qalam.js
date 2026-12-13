#!/usr/bin/env node
// The Qalam command-line tool.
//
// This is the ONLY file allowed to use Node-only features (reading files,
// process arguments, exiting). Everything in src/ stays plain JavaScript so
// the same code can also run in the browser playground later.
//
// Usage:
//   node qalam.js --tokens program.qalam   # show the token list (debug)
//   node qalam.js program.qalam            # run the program (from Phase 4)

import { readFileSync } from 'node:fs';
import process from 'node:process';

import { tokenize } from './src/lexer.js';
import { formatError } from './src/errors.js';

function usage() {
  console.log('Istemaal:');
  console.log('  node qalam.js --tokens program.qalam   # tokens dikhaao (debug)');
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
