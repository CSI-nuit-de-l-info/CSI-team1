import test from 'node:test';
import assert from 'node:assert/strict';
import { animateNumber, jumpProfile } from '../src/museum/motion.js';

test('adjacent short jumps are minor and keep their direction', () => {
  const forward = jumpProfile(2015, 2016, 1);
  assert.equal(forward.direction, 'forward');
  assert.equal(forward.major, false);
  assert.equal(jumpProfile(2016, 2015, 1).direction, 'backward');
});

test('long spans or several stops crossed make a major jump, capped in duration', () => {
  assert.equal(jumpProfile(2006, 2046, 1).major, true);
  assert.equal(jumpProfile(2015, 2017, 3).major, true);
  assert.ok(jumpProfile(2006, 2046, 13).duration <= 1100);
});

test('same-year stops have no direction but still count as a step', () => {
  const same = jumpProfile(2016, 2016, 1);
  assert.equal(same.direction, 'none');
  assert.ok(same.duration > 0);
});

test('animateNumber always lands on the exact target without frames', () => {
  const values = [];
  let done = false;
  animateNumber({ from: 2006, to: 2046, onUpdate: value => values.push(value), onDone: () => { done = true; } });
  assert.deepEqual(values, [2046]);
  assert.equal(done, true);
});
