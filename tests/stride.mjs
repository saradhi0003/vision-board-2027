import assert from 'node:assert/strict';
import { advanceStride } from '../src/stride.js';

const duration = 32 / 30;
for (const hz of [30, 60, 120]) {
  let phase = 0, contacts = 0;
  for (let i = 0; i < hz * 5; i++) {
    const step = advanceStride(phase, 7.45 / (hz * 5), 1 / hz, duration);
    phase = step.phase;
    contacts += Number(step.contact);
  }
  assert.ok(Math.abs(phase - (7.45 / 1.496) % 1) < 1e-10);
  assert.equal(contacts, 10);
}
// Crossing the loop backwards, stopping and jumping between scenes must be silent.
assert.equal(advanceStride(.01, -.04, .03, duration).contact, false);
assert.equal(advanceStride(.79, -.04, .03, duration).contact, false);
assert.equal(advanceStride(.27, .04, .03, duration).contact, true);
assert.deepEqual(advanceStride(.27, 9, .1, duration), {phase:.27, contact:false});
assert.deepEqual(advanceStride(.27, 0, .1, duration), {phase:.27, contact:false});
