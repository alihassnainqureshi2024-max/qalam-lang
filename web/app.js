// The playground's main-thread code. It sets up the editor, the buttons, the
// output panel and the input box, and drives the Web Worker that actually runs
// the program (see worker.js).
//
// It also powers the "Andar dekho" (See inside) panel: it tokenises and parses
// the code in the editor -- on the main thread, because the lexer and parser
// are fast and can never loop forever (only running a program can) -- and shows
// the tokens and the tree. Clicking a box highlights that part of the code.

import { tokenize } from '../src/lexer.js';
import { parseProgram } from '../src/parser.js';
import { NodeType } from '../src/ast.js';

// --- Qalam syntax highlighting ---------------------------------------------
// "Simple mode" matches a list of regular expressions in order and tags each
// match with a token name. CodeMirror then colours each token (see style.css).
// CodeMirror is loaded from the CDN as a global before this module runs.
CodeMirror.defineSimpleMode('qalam', {
  start: [
    { regex: /#.*/, token: 'comment' },
    { regex: /"(?:[^\\"]|\\.)*"?/, token: 'string' },
    { regex: /\b(?:lambai|poocho|adad|lafz|koi_bhi|jodo)\b/, token: 'builtin' },
    {
      regex: /\b(?:rakho|likho|agar|warna|jab|tak|dohrao|baar|har|mein|kaam|wapis|ruko|agla|aur|ya|nahi)\b/,
      token: 'keyword',
    },
    { regex: /\b(?:sach|jhoot|khali)\b/, token: 'atom' },
    { regex: /\b\d+(?:\.\d+)?\b/, token: 'number' },
    { regex: /[=!<>]=|[-+*/%<>=]/, token: 'operator' },
  ],
  meta: { lineComment: '#' },
});

// --- elements --------------------------------------------------------------
const runBtn = document.getElementById('run');
const stopBtn = document.getElementById('stop');
const outputEl = document.getElementById('output');
const examplesSel = document.getElementById('examples');
const inputRow = document.getElementById('input-row');
const inputField = document.getElementById('input-field');
const tokensEl = document.getElementById('tokens');
const treeEl = document.getElementById('tree');

// --- the editor ------------------------------------------------------------
const editor = CodeMirror(document.getElementById('editor'), {
  mode: 'qalam',
  lineNumbers: true,
  lineWrapping: true,
  autofocus: true,
  extraKeys: { 'Ctrl-Enter': startRun, 'Cmd-Enter': startRun },
});

let worker = null;
let errorLine = null; // 0-based line currently highlighted as an error
let nodeMark = null; // the yellow mark put on the code when a box is clicked

// --- output helpers --------------------------------------------------------
function appendOutput(text, cls) {
  const span = document.createElement('span');
  if (cls) span.className = cls;
  span.textContent = text;
  outputEl.appendChild(span);
  outputEl.scrollTop = outputEl.scrollHeight;
}

function clearOutput() {
  outputEl.textContent = '';
}

// --- error line in the editor ----------------------------------------------
function highlightErrorLine(line) {
  clearErrorLine();
  const i = line - 1;
  if (i >= 0 && i < editor.lineCount()) {
    editor.addLineClass(i, 'background', 'cm-error-line');
    errorLine = i;
  }
}

function clearErrorLine() {
  if (errorLine != null) {
    editor.removeLineClass(errorLine, 'background', 'cm-error-line');
    errorLine = null;
  }
}

// --- running ---------------------------------------------------------------
function setRunning(on) {
  runBtn.disabled = on;
  stopBtn.disabled = !on;
}

function startRun() {
  clearOutput();
  clearErrorLine();
  hideInput();
  if (worker) worker.terminate();

  worker = new Worker('worker.js', { type: 'module' });
  worker.onmessage = onWorkerMessage;
  worker.onerror = (e) => {
    appendOutput('Andaruni masla: ' + (e.message || 'anjaan') + '\n', 'err');
    finishRun();
  };

  setRunning(true);
  worker.postMessage({ type: 'run', source: editor.getValue() });
}

function stopRun() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  appendOutput('\n(Program roka gaya.)\n', 'note');
  finishRun();
}

function finishRun() {
  setRunning(false);
  hideInput();
  if (worker) {
    worker.terminate();
    worker = null;
  }
}

function onWorkerMessage(event) {
  const msg = event.data;
  if (msg.type === 'print') {
    appendOutput(msg.text + '\n');
  } else if (msg.type === 'input') {
    askInput(msg.question);
  } else if (msg.type === 'error') {
    appendOutput(msg.message + '\n', 'err');
    if (msg.line != null) highlightErrorLine(msg.line);
    finishRun();
  } else if (msg.type === 'done') {
    finishRun();
  }
}

// --- poocho (input) --------------------------------------------------------
function askInput(question) {
  appendOutput(question, 'prompt'); // show the question in the output
  inputRow.hidden = false;
  inputField.value = '';
  inputField.focus();
}

function sendInput() {
  if (!worker) return;
  const value = inputField.value;
  appendOutput(value + '\n', 'answer'); // echo what was typed
  inputRow.hidden = true;
  worker.postMessage({ type: 'input-answer', value });
}

function hideInput() {
  inputRow.hidden = true;
}

// --- examples menu ---------------------------------------------------------
// Loaded from the examples/ folder. (A static site can't list a folder, so
// the set of files is named here; each is fetched when chosen.)
const EXAMPLES = [
  ['01_salam.qalam', 'Salam (hello world)'],
  ['02_variables.qalam', 'Variables'],
  ['03_agar.qalam', 'agar / warna (faisle)'],
  ['04_jab_tak.qalam', 'jab tak (loop)'],
  ['05_dohrao.qalam', 'dohrao (dohrana)'],
  ['06_har_mein.qalam', 'har ... mein (list loop)'],
  ['07_kaam.qalam', 'kaam (functions)'],
  ['08_list.qalam', 'Lists'],
  ['09_poocho.qalam', 'poocho (sawal)'],
  ['10_recursion.qalam', 'Recursion (factorial)'],
];

function fillExamples() {
  for (const [file, label] of EXAMPLES) {
    const opt = document.createElement('option');
    opt.value = file;
    opt.textContent = label;
    examplesSel.appendChild(opt);
  }
}

async function loadExample(file) {
  try {
    const res = await fetch('../examples/' + file);
    if (!res.ok) throw new Error(res.status);
    editor.setValue(await res.text());
    clearOutput();
    clearErrorLine();
  } catch {
    appendOutput('Misaal load nahi ho saki: ' + file + '\n', 'err');
  }
}

// ===========================================================================
//  "Andar dekho" (See inside): tokens + tree
// ===========================================================================

// A small helper so detail text and error messages are safe to drop into HTML.
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// --- token categories (for colour) -----------------------------------------
// sach/jhoot/khali are keywords in the lexer, but we colour them as "atoms"
// (values), so we check for them BEFORE the general keyword set.
const ATOM_TYPES = new Set(['SACH', 'JHOOT', 'KHALI']);
const KEYWORD_TYPES = new Set([
  'RAKHO', 'LIKHO', 'AGAR', 'WARNA', 'WARNA_AGAR', 'JAB', 'TAK', 'JAB_TAK',
  'DOHRAO', 'BAAR', 'HAR', 'MEIN', 'KAAM', 'WAPIS', 'RUKO', 'AGLA',
  'AUR', 'YA', 'NAHI',
]);
const PUNCT_TYPES = new Set([
  'LPAREN', 'RPAREN', 'LBRACE', 'RBRACE', 'LBRACKET', 'RBRACKET', 'COMMA',
]);

function tokenCategory(type) {
  if (type === 'NUMBER') return 'num';
  if (type === 'STRING') return 'str';
  if (ATOM_TYPES.has(type)) return 'atom';
  if (KEYWORD_TYPES.has(type)) return 'kw';
  if (type === 'IDENT') return 'id';
  if (PUNCT_TYPES.has(type)) return 'punct';
  if (type === 'NEWLINE') return 'nl';
  return 'op';
}

const CATEGORY_LABEL = {
  kw: 'keyword', num: 'number', str: 'text', atom: 'value',
  id: 'naam', punct: 'bracket', op: 'operator', nl: 'nayi line',
};

// --- analyse the editor's code (debounced) ---------------------------------
let analyzeTimer = null;
function scheduleAnalyze() {
  clearTimeout(analyzeTimer);
  analyzeTimer = setTimeout(analyze, 250);
}

function analyze() {
  clearNodeMark();
  const src = editor.getValue();
  let tokens = null;
  let ast = null;
  let tokErr = null;
  let parseErr = null;

  try {
    tokens = tokenize(src);
  } catch (e) {
    tokErr = e;
  }
  if (tokens) {
    try {
      ast = parseProgram(src);
    } catch (e) {
      parseErr = e;
    }
  }

  renderTokens(tokens, tokErr);
  renderTree(ast, tokErr || parseErr, tokens);
}

// --- Tokens tab ------------------------------------------------------------
function renderTokens(tokens, err) {
  tokensEl.innerHTML = '';
  if (err) {
    tokensEl.innerHTML =
      '<div class="si-note">Tokens nahi ban sake:<br>' +
      escapeHtml(err.message) + '</div>';
    return;
  }
  for (const tok of tokens) {
    if (tok.type === 'EOF') continue;
    const chip = document.createElement('button');
    chip.type = 'button';
    const cat = tokenCategory(tok.type);
    chip.className = 'tok tok-' + cat;
    const label = tok.type === 'NEWLINE' ? '↵' : tok.lexeme;
    chip.innerHTML =
      '<span class="tl">' + escapeHtml(label) + '</span>' +
      '<span class="tt">' + CATEGORY_LABEL[cat] + '</span>';
    chip.title = tok.type + '  (line ' + tok.line + ':' + tok.column + ')';
    if (tok.type !== 'NEWLINE') {
      chip.addEventListener('click', () => highlightToken(tok));
    }
    tokensEl.appendChild(chip);
  }
}

// --- Tree tab --------------------------------------------------------------
// We draw the AST as a top-down diagram of boxes joined by lines (the lines
// are drawn with CSS, see style.css). Each box is clickable.

// For a clicked box we highlight the code it covers. To do that we need, for a
// position (line:col), the length of the word that starts there -- which the
// token list gives us. posIndex maps "line:col" -> word length.
let posIndex = new Map();
function buildPosIndex(tokens) {
  const m = new Map();
  if (tokens) {
    for (const t of tokens) {
      if (t.type === 'EOF' || t.type === 'NEWLINE') continue;
      m.set(t.line + ':' + t.column, t.lexeme.length);
    }
  }
  return m;
}

function renderTree(ast, err, tokens) {
  treeEl.innerHTML = '';
  if (err) {
    treeEl.innerHTML =
      '<div class="si-note">Tree abhi nahi ban saka. Pehle masla theek karein:<br>' +
      escapeHtml(err.message) + '</div>';
    return;
  }
  if (!ast) return;

  posIndex = buildPosIndex(tokens);
  const tree = document.createElement('div');
  tree.className = 'tree';
  const ul = document.createElement('ul');
  ul.appendChild(renderNode(ast, null));
  tree.appendChild(ul);
  treeEl.appendChild(tree);
}

function renderNode(node, role) {
  const li = document.createElement('li');

  const box = document.createElement('div');
  const info = nodeInfo(node);
  box.className = 'tree-node ' + info.cls;
  let html = '';
  if (role) html += '<span class="role">' + role + '</span>';
  html += '<span class="nt">' + info.type + '</span>';
  if (info.detail != null) {
    html += '<span class="nd">' + escapeHtml(info.detail) + '</span>';
  }
  box.innerHTML = html;
  box.addEventListener('click', () => highlightNode(node));
  li.appendChild(box);

  const kids = childrenOf(node);
  if (kids.length) {
    const ul = document.createElement('ul');
    for (const { role: r, child } of kids) {
      ul.appendChild(renderNode(child, r));
    }
    li.appendChild(ul);
  }
  return li;
}

// What to write inside a box: a short name, and (sometimes) a detail.
// cls picks the colour: statement (green), expression (blue), value (amber).
function nodeInfo(node) {
  const T = NodeType;
  switch (node.type) {
    case T.Program: return { type: 'Program', detail: null, cls: 'n-stmt' };
    case T.VarDecl: return { type: 'rakho', detail: node.name, cls: 'n-stmt' };
    case T.Assign: return { type: 'badlo (=)', detail: null, cls: 'n-stmt' };
    case T.Print: return { type: 'likho', detail: null, cls: 'n-stmt' };
    case T.If: return { type: 'agar', detail: null, cls: 'n-stmt' };
    case T.While: return { type: 'jab tak', detail: null, cls: 'n-stmt' };
    case T.Repeat: return { type: 'dohrao', detail: null, cls: 'n-stmt' };
    case T.ForEach: return { type: 'har … mein', detail: node.name, cls: 'n-stmt' };
    case T.FuncDecl:
      return { type: 'kaam', detail: node.name + '(' + node.params.join(', ') + ')', cls: 'n-stmt' };
    case T.Return: return { type: 'wapis', detail: null, cls: 'n-stmt' };
    case T.Break: return { type: 'ruko', detail: null, cls: 'n-stmt' };
    case T.Continue: return { type: 'agla', detail: null, cls: 'n-stmt' };
    case T.Block: return { type: 'block { }', detail: null, cls: 'n-stmt' };
    case T.ExprStmt: return { type: 'expression', detail: null, cls: 'n-stmt' };

    case T.Binary: return { type: 'Binary', detail: node.operator, cls: 'n-expr' };
    case T.Logical: return { type: 'Logical', detail: node.operator, cls: 'n-expr' };
    case T.Unary: return { type: 'Unary', detail: node.operator, cls: 'n-expr' };
    case T.Call: return { type: 'Call ( )', detail: null, cls: 'n-expr' };
    case T.Index: return { type: 'Index [ ]', detail: null, cls: 'n-expr' };

    case T.NumberLiteral: return { type: 'number', detail: String(node.value), cls: 'n-lit' };
    case T.StringLiteral: return { type: 'text', detail: JSON.stringify(node.value), cls: 'n-lit' };
    case T.BooleanLiteral: return { type: 'boolean', detail: node.value ? 'sach' : 'jhoot', cls: 'n-lit' };
    case T.NullLiteral: return { type: 'khali', detail: null, cls: 'n-lit' };
    case T.Identifier: return { type: 'naam', detail: node.name, cls: 'n-lit' };
    case T.ListLiteral: return { type: 'list [ ]', detail: null, cls: 'n-lit' };

    default: return { type: node.type, detail: null, cls: 'n-expr' };
  }
}

// The child boxes under a node, each with a small Roman-Urdu role label
// (so the shape of, say, an `agar` reads clearly).
function childrenOf(node) {
  const T = NodeType;
  const out = [];
  const push = (role, child) => { if (child) out.push({ role, child }); };
  const pushEach = (role, arr) => {
    if (arr) for (const c of arr) out.push({ role, child: c });
  };

  switch (node.type) {
    case T.Program: pushEach(null, node.body); break;
    case T.VarDecl: push('value', node.value); break;
    case T.Assign: push('kahan', node.target); push('value', node.value); break;
    case T.Print: pushEach('value', node.args); break;
    case T.If:
      push('shart', node.condition);
      push('to', node.body);
      push('warna', node.elseBranch);
      break;
    case T.While: push('shart', node.condition); push('jism', node.body); break;
    case T.Repeat: push('kitni baar', node.count); push('jism', node.body); break;
    case T.ForEach: push('kis mein', node.iterable); push('jism', node.body); break;
    case T.FuncDecl: push('jism', node.body); break;
    case T.Return: push('value', node.value); break;
    case T.Block: pushEach(null, node.body); break;
    case T.ExprStmt: push(null, node.expression); break;
    case T.Binary:
    case T.Logical:
      push('baayaan', node.left);
      push('daayaan', node.right);
      break;
    case T.Unary: push(null, node.operand); break;
    case T.Call: push('kaam', node.callee); pushEach('value', node.args); break;
    case T.Index: push('kis mein', node.object); push('konsa', node.index); break;
    case T.ListLiteral: pushEach(null, node.elements); break;
    default: break; // literals have no children
  }
  return out;
}

// --- highlighting the code -------------------------------------------------
function clearNodeMark() {
  if (nodeMark) {
    nodeMark.clear();
    nodeMark = null;
  }
}

function before(l1, c1, l2, c2) {
  return l1 < l2 || (l1 === l2 && c1 < c2);
}

// Walk a node and everything inside it, calling cb with each position found.
function walkPositions(node, cb) {
  if (node == null || typeof node !== 'object') return;
  if (typeof node.type === 'string') cb(node.line, node.column);
  for (const key in node) {
    if (key === 'type' || key === 'line' || key === 'column') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((x) => walkPositions(x, cb));
    else if (v && typeof v === 'object' && typeof v.type === 'string') walkPositions(v, cb);
  }
}

// The stretch of code a node covers: from its earliest position to its latest.
function nodeSpan(node) {
  let start = null;
  let end = null;
  walkPositions(node, (line, col) => {
    if (line == null || col == null) return;
    if (!start || before(line, col, start.line, start.col)) start = { line, col };
    if (!end || before(end.line, end.col, line, col)) end = { line, col };
  });
  if (!start) return null;
  return { startLine: start.line, startCol: start.col, endLine: end.line, endCol: end.col };
}

function highlightNode(node) {
  clearNodeMark();
  const span = nodeSpan(node);
  if (!span) return;
  const from = { line: span.startLine - 1, ch: span.startCol - 1 };
  const endLen = posIndex.get(span.endLine + ':' + span.endCol) || 1;
  const to = { line: span.endLine - 1, ch: span.endCol - 1 + endLen };
  nodeMark = editor.markText(from, to, { className: 'cm-node-highlight' });
  editor.scrollIntoView(from, 60);
}

function highlightToken(tok) {
  clearNodeMark();
  if (tok.line == null) return;
  const from = { line: tok.line - 1, ch: tok.column - 1 };
  const len = tok.lexeme ? tok.lexeme.length : 1;
  const to = { line: tok.line - 1, ch: tok.column - 1 + Math.max(len, 1) };
  nodeMark = editor.markText(from, to, { className: 'cm-node-highlight' });
  editor.scrollIntoView(from, 60);
}

// --- tab switching ---------------------------------------------------------
function setupTabs() {
  const tabs = document.querySelectorAll('.tab');
  const panels = {
    tokens: document.getElementById('si-tokens'),
    tree: document.getElementById('si-tree'),
  };
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      for (const t of tabs) t.classList.toggle('active', t === tab);
      const which = tab.dataset.tab;
      panels.tokens.hidden = which !== 'tokens';
      panels.tree.hidden = which !== 'tree';
    });
  }
}

// --- wiring ----------------------------------------------------------------
runBtn.addEventListener('click', startRun);
stopBtn.addEventListener('click', stopRun);
inputRow.addEventListener('submit', (e) => {
  e.preventDefault();
  sendInput();
});
examplesSel.addEventListener('change', () => loadExample(examplesSel.value));
editor.on('change', scheduleAnalyze);

setupTabs();
fillExamples();
loadExample(EXAMPLES[0][0]); // start with hello world
analyze(); // show tokens/tree for the first example right away
