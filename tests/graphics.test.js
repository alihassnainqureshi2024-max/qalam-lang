// Tests for the drawing (graphics) built-ins. We use a tiny host that just
// records every draw command, so we can check each built-in sends the right
// one -- without needing a real canvas.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { run } from '../src/interpreter.js';
import { COLOURS } from '../src/graphics.js';

// A host that captures printed lines and recorded draw commands.
function makeHost() {
  const cmds = [];
  const lines = [];
  const host = {
    print: (t) => lines.push(t),
    input: async () => '',
    draw: (cmd) => cmds.push(cmd),
  };
  return { host, cmds, lines };
}

test('each drawing built-in sends the right command', async () => {
  const { host, cmds } = makeHost();
  const src = [
    'aage(50)',
    'peeche(10)',
    'dayen(90)',
    'bayen(45)',
    'rang("laal")',
    'qalam_upar()',
    'qalam_neeche()',
    'saaf()',
  ].join('\n');
  await run(src, host);
  assert.deepEqual(cmds, [
    { op: 'forward', dist: 50 },
    { op: 'forward', dist: -10 },
    { op: 'turn', deg: 90 },
    { op: 'turn', deg: -45 },
    { op: 'color', value: COLOURS.laal, name: 'laal' },
    { op: 'penup' },
    { op: 'pendown' },
    { op: 'clear' },
  ]);
});

test('rang accepts every colour name', async () => {
  for (const name of Object.keys(COLOURS)) {
    const { host, cmds } = makeHost();
    await run(`rang("${name}")`, host);
    assert.deepEqual(cmds, [{ op: 'color', value: COLOURS[name], name }]);
  }
});

test('rang trims and ignores case', async () => {
  const { host, cmds } = makeHost();
  await run('rang("  LAAL  ")', host);
  assert.deepEqual(cmds, [{ op: 'color', value: COLOURS.laal, name: 'laal' }]);
});

test('an unknown colour is a friendly runtime error', async () => {
  const { host } = makeHost();
  await assert.rejects(
    () => run('rang("mango")', host),
    (err) => err.isQalamError && err.stage === 'runtime' && /rang maloom nahi/.test(err.message),
  );
});

test('a drawing move needs a number', async () => {
  const { host } = makeHost();
  await assert.rejects(
    () => run('aage("bohat")', host),
    (err) => err.isQalamError && err.stage === 'runtime' && /aage/.test(err.message),
  );
});

test('a drawing program also prints normally', async () => {
  const { host, lines } = makeHost();
  await run('likho "chalo"\naage(10)', host);
  assert.deepEqual(lines, ['chalo']);
});

test('drawing commands are safely ignored by a host without a pen', async () => {
  // A host with no draw() (like the examples test host) must not crash.
  const lines = [];
  const host = { print: (t) => lines.push(t), input: async () => '' };
  await run('aage(10)\nrang("laal")\nlikho "theek"', host);
  assert.deepEqual(lines, ['theek']);
});
