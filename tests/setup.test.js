import { test } from 'node:test';
import assert from 'node:assert/strict';

// Phase 0 sanity check.
// This test does not test Qalam yet (there is no language code).
// Its job is to prove that the toolchain is working before we build
// anything: that Node's built-in test runner finds and runs our tests,
// and that we can use ES modules (the `import` lines above).
test('setup: the test runner and ES modules work', () => {
  assert.equal(1 + 1, 2);
});
