import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { run } from '../src/interpreter.js';

// What each example program should print (from the comment at the bottom of
// each file), and any input poocho should receive. If these ever drift from
// the comments, update both together.
const EXPECTED = {
  '01_salam.qalam': {
    out: ['Assalam o Alaikum'],
  },
  '02_variables.qalam': {
    out: ['Mera naam Ali hai', 'Marks: 72'],
  },
  '03_agar.qalam': {
    out: ['B grade'],
  },
  '04_jab_tak.qalam': {
    out: ['1', '2', '3', '4', '5'],
  },
  '05_dohrao.qalam': {
    out: ['Pakistan', 'Pakistan', 'Pakistan'],
  },
  '06_har_mein.qalam': {
    out: ['Total: 60'],
  },
  '07_kaam.qalam': {
    out: ['Assalam o Alaikum, Ayesha', '2 aur 3 ka jama: 5'],
  },
  '08_list.qalam': {
    out: ['Pehla phal: seb', 'Teesra phal: aam', 'Kitne phal: 4'],
  },
  '09_poocho.qalam': {
    inputs: ['Ali', '12'],
    out: ['Khush aamdeed, Ali', 'Agle saal aap 13 saal ke ho jayenge'],
  },
  '10_recursion.qalam': {
    out: ['5 ka factorial: 120'],
  },
};

// A host that captures printed lines and feeds canned answers to poocho.
function makeHost(inputs = []) {
  const lines = [];
  let i = 0;
  const host = {
    print: (t) => lines.push(t),
    input: async () => (i < inputs.length ? inputs[i++] : ''),
  };
  return { host, lines };
}

for (const [file, expected] of Object.entries(EXPECTED)) {
  test(`example ${file} prints exactly what its comment says`, async () => {
    const src = await readFile(new URL(`../examples/${file}`, import.meta.url), 'utf8');
    const { host, lines } = makeHost(expected.inputs);
    await run(src, host);
    assert.deepEqual(lines, expected.out);
  });
}
