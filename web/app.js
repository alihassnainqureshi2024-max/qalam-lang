// The playground's main-thread code. It sets up the editor, the buttons, the
// output panel and the input box, and drives the Web Worker that actually runs
// the program (see worker.js).

(function () {
  'use strict';

  // --- Qalam syntax highlighting -------------------------------------------
  // "Simple mode" matches a list of regular expressions in order and tags each
  // match with a token name. CodeMirror then colours each token (see style.css).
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

  // --- elements ------------------------------------------------------------
  const runBtn = document.getElementById('run');
  const stopBtn = document.getElementById('stop');
  const outputEl = document.getElementById('output');
  const examplesSel = document.getElementById('examples');
  const inputRow = document.getElementById('input-row');
  const inputField = document.getElementById('input-field');

  // --- the editor ----------------------------------------------------------
  const editor = CodeMirror(document.getElementById('editor'), {
    mode: 'qalam',
    lineNumbers: true,
    lineWrapping: true,
    autofocus: true,
    extraKeys: { 'Ctrl-Enter': startRun, 'Cmd-Enter': startRun },
  });

  let worker = null;
  let errorLine = null; // 0-based line currently highlighted as an error

  // --- output helpers ------------------------------------------------------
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

  // --- error line in the editor --------------------------------------------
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

  // --- running -------------------------------------------------------------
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

  // --- poocho (input) ------------------------------------------------------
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

  // --- examples menu -------------------------------------------------------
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

  // --- wiring --------------------------------------------------------------
  runBtn.addEventListener('click', startRun);
  stopBtn.addEventListener('click', stopRun);
  inputRow.addEventListener('submit', (e) => {
    e.preventDefault();
    sendInput();
  });
  examplesSel.addEventListener('change', () => loadExample(examplesSel.value));

  fillExamples();
  loadExample(EXAMPLES[0][0]); // start with hello world
})();
