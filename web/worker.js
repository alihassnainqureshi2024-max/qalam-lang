// The playground runs Qalam programs inside this Web Worker -- a separate
// background thread. Two reasons:
//  1. The page never freezes, even if the program has a slow or infinite loop.
//  2. The Stop button can end a runaway program instantly (worker.terminate()).
//
// It imports the SAME src/ modules the terminal uses. Those modules use no
// Node-only APIs, so they run here in the browser worker unchanged.
//
// It talks to the page with messages:
//   page -> worker:  { type:'run', source }   { type:'input-answer', value }
//   worker -> page:  { type:'print', text }   { type:'input', question }
//                    { type:'draw', cmd }     { type:'done' }
//                    { type:'error', message, line }

import { run } from '../src/interpreter.js';
import { formatError } from '../src/errors.js';

// When the program calls poocho, we ask the page and wait for the answer.
let resolveInput = null;

const host = {
  print(text) {
    self.postMessage({ type: 'print', text: String(text) });
  },
  input(question) {
    self.postMessage({ type: 'input', question: String(question) });
    return new Promise((resolve) => {
      resolveInput = resolve;
    });
  },
  // A drawing command (move/turn/colour/pen/clear). The page animates it on
  // the canvas; see app.js. We just hand it over and carry on.
  draw(cmd) {
    self.postMessage({ type: 'draw', cmd });
  },
};

self.onmessage = async (event) => {
  const msg = event.data;

  if (msg.type === 'run') {
    try {
      await run(msg.source, host);
      self.postMessage({ type: 'done' });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: formatError(err, msg.source),
        line: err && err.line != null ? err.line : null,
      });
    }
  } else if (msg.type === 'input-answer') {
    const resolve = resolveInput;
    resolveInput = null;
    if (resolve) resolve(msg.value);
  }
};
