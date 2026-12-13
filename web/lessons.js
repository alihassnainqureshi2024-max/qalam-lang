// The Sabaq (Lessons) page. Eight short lessons; each has an example to run
// and two exercises with a "Check karo" button that runs the student's code
// and compares the result. Progress (and the code they typed) is saved in the
// browser with localStorage, so it is still there next time.
//
// Code runs in the SAME Web Worker as the playground (worker.js), so a loop
// that never ends can't freeze the page, and we still get the printed lines
// and the drawing commands back to check the answer.

// ---------------------------------------------------------------------------
//  Running code and checking answers
// ---------------------------------------------------------------------------

// Run one program in a fresh worker. Resolves with the printed lines, the
// drawing commands, and an error message (or null). A slow/endless program is
// cut off after a few seconds.
function runViaWorker(source) {
  return new Promise((resolve) => {
    const worker = new Worker('worker.js', { type: 'module' });
    const lines = [];
    const cmds = [];
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(
      () => finish({ lines, cmds, error: 'Program bohot der le raha hai -- shayad koi loop kabhi khatam nahi hota.' }),
      6000,
    );

    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === 'print') lines.push(msg.text);
      else if (msg.type === 'draw') cmds.push(msg.cmd);
      else if (msg.type === 'input') worker.postMessage({ type: 'input-answer', value: '' }); // no poocho in lessons
      else if (msg.type === 'error') finish({ lines, cmds, error: msg.message });
      else if (msg.type === 'done') finish({ lines, cmds, error: null });
    };
    worker.onerror = () => finish({ lines, cmds, error: 'Andaruni masla.' });
    worker.postMessage({ type: 'run', source });
  });
}

// Compare printed output, ignoring spaces at the ends of lines.
function sameLines(got, expected) {
  if (got.length !== expected.length) return false;
  for (let i = 0; i < got.length; i++) {
    if (String(got[i]).trim() !== String(expected[i]).trim()) return false;
  }
  return true;
}

// A simple "signature" of the pen's movements (forward/turn only), ignoring
// colour and the direction of a turn -- so a square drawn left or right both
// count. Used to check the drawing exercises.
function moveSignature(cmds) {
  const parts = [];
  for (const c of cmds) {
    if (c.op === 'forward') parts.push('f' + Math.round(Math.abs(c.dist)));
    else if (c.op === 'turn') parts.push('t' + Math.round(Math.abs(c.deg)));
  }
  return parts.join(',');
}

function repeatSig(unit, times) {
  return Array(times).fill(unit).join(',');
}

// Does the code use at least one of the required words? (So, e.g., the loop
// exercise really uses a loop, not five separate likho lines.)
function usesAny(source, words) {
  return words.some((w) => source.includes(w));
}

// ---------------------------------------------------------------------------
//  The eight lessons
// ---------------------------------------------------------------------------
// Each lesson: id, title (Roman Urdu), english (one-line English help),
// explain (short Roman Urdu), example (code to run), and two exercises.
// Each exercise: prompt (Roman Urdu), starter code, optional mustUse words,
// draw:true for drawing exercises, and check(lines, cmds) -> true/false.

const LESSONS = [
  {
    id: 'l1',
    title: 'likho — likhwana',
    english: 'likho prints text or numbers to the screen.',
    explain:
      '`likho` computer se kuch likhwata hai. Text ko "double quotes" mein likho. ' +
      'Ek se zyada cheezein comma (,) se alag karo -- woh ek space ke saath jur jati hain.',
    example: 'likho "Assalam o Alaikum!"\nlikho "Mera naam Qalam hai"\nlikho "Marks:", 100',
    exercises: [
      {
        prompt: 'Do alag lines par yeh do lafz likhwao: pehle "Salam", phir "Pakistan".',
        starter: '# Yahan do likho likho\nlikho "Salam"\n',
        check: (lines) => sameLines(lines, ['Salam', 'Pakistan']),
      },
      {
        prompt: 'Ek hi line par likhwao: Marks: 100 -- lafz aur number ko comma se joro.',
        starter: '# likho "Marks:", 100  jaisa kuch\n',
        check: (lines) => sameLines(lines, ['Marks: 100']),
      },
    ],
  },
  {
    id: 'l2',
    title: 'rakho — variable (dabba)',
    english: 'rakho makes a variable: a labelled box that stores a value.',
    explain:
      '`rakho` ek variable (dabba) banata hai jis mein koi value rakhi jati hai, ' +
      'jaise `rakho marks = 72`. Phir us naam ko kahin bhi istemaal kar sakte ho.',
    example: 'rakho naam = "Sara"\nrakho umar = 10\nlikho "Naam:", naam\nlikho "Umar:", umar',
    exercises: [
      {
        prompt: 'Ek variable "sheher" banao jis mein "Lahore" ho. Phir likhwao: Mera sheher Lahore hai',
        starter: 'rakho sheher = "Lahore"\n# ab likho...\n',
        check: (lines) => sameLines(lines, ['Mera sheher Lahore hai']),
      },
      {
        prompt: 'Do variable banao: a = 5 aur b = 3. Phir dono ko ek line par likhwao: 5 aur 3',
        starter: 'rakho a = 5\nrakho b = 3\n# ab likho a, "aur", b\n',
        check: (lines) => sameLines(lines, ['5 aur 3']),
      },
    ],
  },
  {
    id: 'l3',
    title: 'Hisaab — maths',
    english: 'Maths: + - * / % and ( ). Times and divide happen before plus and minus.',
    explain:
      'Qalam hisaab bhi karta hai: `+` jama, `-` tafreeq, `*` zarb, `/` taqseem, `%` baaqi. ' +
      'Zarb aur taqseem, jama/tafreeq se pehle hote hain. Tarteeb badalne ke liye `( )` lagao.',
    example: 'likho 2 + 3 * 4\nlikho (2 + 3) * 4\nrakho total = 10 + 5\nlikho "Total:", total',
    exercises: [
      {
        prompt: '7 ko 6 se zarb (multiply) kar ke jawab likhwao. (Jawab 42 aana chahiye.)',
        starter: '# likho 7 * 6\n',
        check: (lines) => sameLines(lines, ['42']),
      },
      {
        prompt: 'rakho qeemat = 250 aur tadaad = 3. Dono ka zarb likhwao: Kul: 750',
        starter: 'rakho qeemat = 250\nrakho tadaad = 3\n# ab likho "Kul:", qeemat * tadaad\n',
        check: (lines) => sameLines(lines, ['Kul: 750']),
      },
    ],
  },
  {
    id: 'l4',
    title: 'agar / warna — faisla',
    english: 'agar runs code if a condition is true; warna is the else part.',
    explain:
      '`agar` ek shart check karta hai. Agar shart sach ho to `{ }` wala chalta hai, ' +
      'warna `warna { }` wala. Moazna ke liye: `==` barabar, `!=` barabar nahi, ' +
      '`< > <= >=`.',
    example:
      'rakho marks = 72\nagar marks >= 50 {\n    likho "Pass"\n} warna {\n    likho "Fail"\n}',
    exercises: [
      {
        prompt: 'rakho umar = 20. Agar umar 18 se bari ya barabar ho to likho "Baligh", warna "Bacha".',
        starter: 'rakho umar = 20\nagar umar >= 18 {\n    # ...\n} warna {\n    # ...\n}\n',
        mustUse: ['agar'],
        check: (lines) => sameLines(lines, ['Baligh']),
      },
      {
        prompt: 'rakho number = 7. Agar number 10 se chota ho to likho "Chota", warna "Bara".',
        starter: 'rakho number = 7\n# agar ... warna ...\n',
        mustUse: ['agar'],
        check: (lines) => sameLines(lines, ['Chota']),
      },
    ],
  },
  {
    id: 'l5',
    title: 'Loops — jab tak, dohrao',
    english: 'Loops repeat. dohrao N baar repeats N times; jab tak repeats while true.',
    explain:
      'Loop ek kaam baar baar karta hai. `dohrao 3 baar { ... }` teen martaba chalega. ' +
      '`jab tak shart { ... }` tab tak chalta hai jab tak shart sach hai (counter barhana na bhoolo!).',
    example:
      'dohrao 3 baar {\n    likho "Pakistan"\n}\nrakho i = 1\njab tak i <= 3 {\n    likho i\n    i = i + 1\n}',
    exercises: [
      {
        prompt: 'dohrao istemaal kar ke "Salam" 5 martaba likhwao (har ek apni line par).',
        starter: 'dohrao 5 baar {\n    # ...\n}\n',
        mustUse: ['dohrao'],
        check: (lines) => sameLines(lines, ['Salam', 'Salam', 'Salam', 'Salam', 'Salam']),
      },
      {
        prompt: 'Loop se 1 se 5 tak number likhwao (har number apni line par). dohrao ya jab tak, dono theek hain.',
        starter: 'rakho i = 1\njab tak i <= 5 {\n    # likho i, phir i barhao\n}\n',
        mustUse: ['dohrao', 'jab tak'],
        check: (lines) => sameLines(lines, ['1', '2', '3', '4', '5']),
      },
    ],
  },
  {
    id: 'l6',
    title: 'Lists — fehrist',
    english: 'A list holds many values. list[0] is the first. har x mein list loops over each.',
    explain:
      'List cheezon ki fehrist hai: `rakho phal = ["seb", "aam"]`. Pehli cheez `phal[0]` ' +
      'hai (ginti 0 se shuru hoti hai). `lambai(list)` tadaad deta hai. ' +
      '`har x mein list { }` har cheez par chalta hai.',
    example:
      'rakho phal = ["seb", "aam", "kela"]\nlikho "Pehla:", phal[0]\nlikho "Kitne:", lambai(phal)\nhar p mein phal {\n    likho p\n}',
    exercises: [
      {
        prompt: 'Ek list rang = ["laal", "neela"] banao aur uski lambai likhwao. (Jawab 2.)',
        starter: 'rakho rang = ["laal", "neela"]\n# likho lambai(rang)\n',
        check: (lines) => sameLines(lines, ['2']),
      },
      {
        prompt: 'List adaad = [10, 20, 30] banao, phir har loop se har number likhwao (har ek apni line par).',
        starter: 'rakho adaad = [10, 20, 30]\nhar n mein adaad {\n    # likho n\n}\n',
        mustUse: ['har '],
        check: (lines) => sameLines(lines, ['10', '20', '30']),
      },
    ],
  },
  {
    id: 'l7',
    title: 'kaam — functions',
    english: 'kaam defines your own command (a function); wapis returns a value.',
    explain:
      '`kaam` apna khud ka hukm banata hai jise baar baar bula sakte ho. `wapis` se ' +
      'jawab wapas aata hai. Jaise `kaam jama(a, b) { wapis a + b }`, phir `jama(2, 3)`.',
    example:
      'kaam salam(naam) {\n    likho "Salam,", naam\n}\nsalam("Ali")\nsalam("Sara")\n\nkaam jama(a, b) {\n    wapis a + b\n}\nlikho jama(5, 7)',
    exercises: [
      {
        prompt: 'Ek kaam murabba(n) banao jo n * n wapis kare. Phir murabba(4) ka jawab likhwao. (Jawab 16.)',
        starter: 'kaam murabba(n) {\n    # wapis n * n\n}\n# likho murabba(4)\n',
        mustUse: ['kaam'],
        check: (lines) => sameLines(lines, ['16']),
      },
      {
        prompt: 'Ek kaam bara(a, b) banao jo dono mein se bara number wapis kare. Phir bara(3, 9) likhwao. (Jawab 9.)',
        starter: 'kaam bara(a, b) {\n    agar a > b {\n        # wapis a\n    } warna {\n        # wapis b\n    }\n}\n# likho bara(3, 9)\n',
        mustUse: ['kaam'],
        check: (lines) => sameLines(lines, ['9']),
      },
    ],
  },
  {
    id: 'l8',
    title: 'Tasveer — qalam se drawing',
    english: 'Turtle drawing: aage/peeche move, dayen/bayen turn, rang sets the colour.',
    explain:
      'Qalam (pen) se tasveer banti hai. `aage(n)` aage chalo, `peeche(n)` peeche. ' +
      '`dayen(d)` daayein mudo, `bayen(d)` baayein. `rang("laal")` rang badlo, ' +
      '`saaf()` sab saaf karo. Loop se asaani se shaklein banao.',
    example: 'rang("laal")\ndohrao 4 baar {\n    aage(100)\n    dayen(90)\n}',
    exercises: [
      {
        prompt: 'Ek murabba (square) banao jiska har side 80 ho. (dohrao 4 baar, aage 80, dayen 90.)',
        starter: 'dohrao 4 baar {\n    # aage 80, phir dayen 90\n}\n',
        draw: true,
        check: (lines, cmds) => moveSignature(cmds) === repeatSig('f80,t90', 4),
      },
      {
        prompt: 'Ek musalas (triangle) banao: 3 side, har side 100, har mor 120 degree.',
        starter: 'dohrao 3 baar {\n    # aage 100, phir dayen 120\n}\n',
        draw: true,
        check: (lines, cmds) => moveSignature(cmds) === repeatSig('f100,t120', 3),
      },
    ],
  },
];

// ---------------------------------------------------------------------------
//  Saving progress in the browser (localStorage)
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'qalam_sabaq_v1';

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { done: {}, code: {} };
  } catch {
    return { done: {}, code: {} };
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage may be full or blocked -- progress just won't persist */
  }
}

const state = loadState();

function exKey(lessonIdx, exIdx) {
  return LESSONS[lessonIdx].id + '-' + exIdx;
}

function isExDone(lessonIdx, exIdx) {
  return !!state.done[exKey(lessonIdx, exIdx)];
}

function isLessonDone(lessonIdx) {
  return isExDone(lessonIdx, 0) && isExDone(lessonIdx, 1);
}

function markExDone(lessonIdx, exIdx) {
  state.done[exKey(lessonIdx, exIdx)] = true;
  saveState(state);
}

function saveExCode(lessonIdx, exIdx, code) {
  state.code[exKey(lessonIdx, exIdx)] = code;
  saveState(state);
}

// ---------------------------------------------------------------------------
//  Drawing (for the drawing lesson): paint the final picture, no animation
// ---------------------------------------------------------------------------

function renderDrawing(cmds, canvas) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  let x = size / 2, y = size / 2, heading = 0, down = true, color = '#1f2933';
  for (const c of cmds) {
    if (c.op === 'color') color = c.value;
    else if (c.op === 'penup') down = false;
    else if (c.op === 'pendown') down = true;
    else if (c.op === 'clear') { ctx.clearRect(0, 0, size, size); x = size / 2; y = size / 2; heading = 0; down = true; }
    else if (c.op === 'forward') {
      const rad = (heading * Math.PI) / 180;
      const nx = x + Math.sin(rad) * c.dist;
      const ny = y - Math.cos(rad) * c.dist;
      if (down) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
      }
      x = nx;
      y = ny;
    } else if (c.op === 'turn') {
      heading += c.deg;
    }
  }
}

// ---------------------------------------------------------------------------
//  Building the page
// ---------------------------------------------------------------------------

const pillsEl = document.getElementById('lesson-pills');
const rootEl = document.getElementById('lesson-root');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');

let currentLesson = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// A block with a code box, a button, an output area and (for drawing) a canvas.
function makeCodeBlock({ code, buttonText, onRun, withCanvas }) {
  const block = el('div', 'code-block');

  const textarea = el('textarea', 'code-box');
  textarea.value = code;
  textarea.spellcheck = false;
  textarea.rows = Math.max(3, code.split('\n').length + 1);
  block.appendChild(textarea);

  const bar = el('div', 'code-bar');
  const button = el('button', 'btn btn-run', buttonText);
  button.type = 'button';
  bar.appendChild(button);
  block.appendChild(bar);

  const out = el('pre', 'code-out');
  out.hidden = true;
  block.appendChild(out);

  let canvas = null;
  if (withCanvas) {
    canvas = el('canvas', 'code-canvas');
    canvas.width = 260;
    canvas.height = 260;
    canvas.hidden = true;
    block.appendChild(canvas);
  }

  button.addEventListener('click', () => onRun(textarea, button, out, canvas));
  return { block, textarea, out, canvas };
}

// Show the result (text + drawing) of a run in an output area.
function showResult(result, out, canvas) {
  out.hidden = false;
  out.classList.toggle('is-error', !!result.error);
  if (result.error) {
    out.textContent = result.error;
  } else {
    out.textContent = result.lines.length ? result.lines.join('\n') : '(kuch nahi likha)';
  }
  if (canvas) {
    if (result.cmds.length) {
      canvas.hidden = false;
      renderDrawing(result.cmds, canvas);
    } else {
      canvas.hidden = true;
    }
  }
}

function renderLesson(idx) {
  currentLesson = idx;
  const lesson = LESSONS[idx];
  rootEl.innerHTML = '';
  rootEl.scrollIntoView({ block: 'start', behavior: 'smooth' });

  const card = el('section', 'lesson-card');

  // Heading
  const head = el('div', 'lesson-head');
  head.appendChild(el('span', 'lesson-num', 'Sabaq ' + (idx + 1)));
  head.appendChild(el('h2', 'lesson-title', lesson.title));
  card.appendChild(head);

  card.appendChild(el('p', 'lesson-explain', lesson.explain.replace(/`/g, '')));
  card.appendChild(el('p', 'lesson-english', 'English: ' + lesson.english));

  // Example
  card.appendChild(el('h3', 'block-label', 'Misaal — chala kar dekho'));
  const ex = makeCodeBlock({
    code: lesson.example,
    buttonText: '▶ Chalao',
    withCanvas: lesson.id === 'l8',
    onRun: async (ta, btn, out, canvas) => {
      btn.disabled = true;
      out.hidden = false;
      out.classList.remove('is-error');
      out.textContent = 'Chal raha hai...';
      const result = await runViaWorker(ta.value);
      showResult(result, out, canvas);
      btn.disabled = false;
    },
  });
  card.appendChild(ex.block);

  // Exercises
  card.appendChild(el('h3', 'block-label', 'Mashq — apni baari'));
  lesson.exercises.forEach((exercise, exIdx) => {
    card.appendChild(makeExercise(idx, exIdx, exercise));
  });

  rootEl.appendChild(card);
}

function makeExercise(lessonIdx, exIdx, exercise) {
  const wrap = el('div', 'exercise');
  if (isExDone(lessonIdx, exIdx)) wrap.classList.add('done');

  const top = el('div', 'exercise-top');
  top.appendChild(el('span', 'exercise-tick', '✓'));
  top.appendChild(el('p', 'exercise-prompt', 'Mashq ' + (exIdx + 1) + ': ' + exercise.prompt));
  wrap.appendChild(top);

  const savedCode = state.code[exKey(lessonIdx, exIdx)];
  const feedback = el('p', 'exercise-feedback');
  feedback.hidden = true;

  const cb = makeCodeBlock({
    code: savedCode != null ? savedCode : exercise.starter,
    buttonText: '✔ Check karo',
    withCanvas: !!exercise.draw,
    onRun: async (ta, btn, out, canvas) => {
      const code = ta.value;
      saveExCode(lessonIdx, exIdx, code);

      if (exercise.mustUse && !usesAny(code, exercise.mustUse)) {
        feedback.hidden = false;
        feedback.className = 'exercise-feedback fail';
        feedback.textContent = 'Is sabaq ka tareeqa istemaal karo (jaise: ' + exercise.mustUse[0].trim() + ').';
        return;
      }

      btn.disabled = true;
      out.hidden = false;
      out.classList.remove('is-error');
      out.textContent = 'Check kar rahe hain...';
      const result = await runViaWorker(code);
      showResult(result, out, canvas);
      btn.disabled = false;

      feedback.hidden = false;
      if (result.error) {
        feedback.className = 'exercise-feedback fail';
        feedback.textContent = 'Masla aaya -- oopar error parho aur theek karo.';
        return;
      }
      if (exercise.check(result.lines, result.cmds)) {
        feedback.className = 'exercise-feedback pass';
        feedback.textContent = 'Shabaash! ✅ Bilkul theek.';
        wrap.classList.add('done');
        markExDone(lessonIdx, exIdx);
        updateProgress();
      } else {
        feedback.className = 'exercise-feedback fail';
        feedback.textContent = 'Abhi theek nahi ❌ -- apna natija dekho aur dobara koshish karo.';
      }
    },
  });

  // Save the student's code as they type (so it is there next time).
  cb.textarea.addEventListener('input', () => saveExCode(lessonIdx, exIdx, cb.textarea.value));

  wrap.appendChild(cb.block);
  wrap.appendChild(feedback);
  return wrap;
}

function buildPills() {
  pillsEl.innerHTML = '';
  LESSONS.forEach((lesson, idx) => {
    const pill = el('button', 'pill', (idx + 1) + '. ' + lesson.title.split(' — ')[0]);
    pill.type = 'button';
    pill.dataset.idx = String(idx);
    pill.addEventListener('click', () => {
      renderLesson(idx);
      refreshPillState();
    });
    pillsEl.appendChild(pill);
  });
}

function refreshPillState() {
  const pills = pillsEl.querySelectorAll('.pill');
  pills.forEach((pill, idx) => {
    pill.classList.toggle('active', idx === currentLesson);
    pill.classList.toggle('done', isLessonDone(idx));
  });
}

function updateProgress() {
  let done = 0;
  for (let i = 0; i < LESSONS.length; i++) if (isLessonDone(i)) done++;
  progressFill.style.width = Math.round((done / LESSONS.length) * 100) + '%';
  progressText.textContent = done + ' / ' + LESSONS.length + ' sabaq mukammal';
  refreshPillState();
}

// --- start ---
buildPills();
updateProgress();
renderLesson(0);
refreshPillState();
