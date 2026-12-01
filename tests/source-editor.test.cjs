const assert = require('node:assert/strict');
const test = require('node:test');
const { generate, sourceValue, sourcePoints, sourcePreset, originalSourcePreset, fitModels } = require('../web/model.js').createModel();

const settings = {
  count: 80, seed: 23, coverage: 'uniform', noise: 'gaussian', scale: 0.2,
  split: 'random', fraction: 30,
};

test('named source recipes still reproduce the earlier seeded experiments', () => {
  const original = {
    sine: x => 0.72 * Math.sin(2 * Math.PI * x) + 0.28 * Math.cos(5 * Math.PI * x),
    polynomial: x => (0.8 * x - 0.65) * x * x + 0.4 * x + 0.25,
    step: x => x < 0 ? -0.65 : 0.65,
  };
  for (const [type, expected] of Object.entries(original)) {
    const preset = originalSourcePreset(type);
    const observations = generate({ ...settings, source: preset, scale: 0 });
    assert.deepEqual(observations, generate({ ...settings, source: type, scale: 0 }));
    for (const [x, y] of [...observations.training, ...observations.test]) assert.equal(y, expected(x));
  }
  assert.deepEqual(sourcePoints(originalSourcePreset('step')), [[-1, -0.65], [0, -0.65], [0, 0.65], [1, 0.65]]);
});

test('new curve presets start with five active frequencies, degree five or five distinct jumps', () => {
  const { components } = sourcePreset('sine');
  assert.equal(components.length, 5);
  assert.equal(new Set(components.map(w => w.frequency)).size, 5);
  assert.ok(components.every(w => w.frequency > 0 && w.amplitude !== 0));
  const polynomial = sourcePreset('polynomial');
  assert.equal(polynomial.coefficients.length, 6);
  assert.notEqual(polynomial.coefficients[5], 0);
  polynomial.coefficients[5] = 0;
  assert.notEqual(sourcePreset('polynomial').coefficients[5], 0);
  const steps = sourcePreset('step');
  assert.equal(steps.jumps.length, 5);
  assert.ok(steps.jumps.every(({ location, delta }, i) =>
    location > (i ? steps.jumps[i - 1].location : -1) && location < 1 && delta !== 0));
  assert.equal(sourcePoints(steps).length, 12);
});

test('one and three waves use cycles per x unit and phases in degrees', () => {
  const source = { type: 'sine', components: [{ frequency: 1, amplitude: 1, phase: 0 }] };
  assert.equal(sourceValue(0, source), 0);
  assert.equal(sourceValue(0.25, source), 1);
  source.components.push({ frequency: 2, amplitude: 0.5, phase: 90 }, { frequency: 3, amplitude: 0.25, phase: 180 });
  assert.ok(Math.abs(sourceValue(0, source) - 0.5) < 1e-14);
  assert.ok(Math.abs(sourceValue(0.25, source) - 0.75) < 1e-14);
  const fast = { type: 'sine', components: [{ frequency: 100, amplitude: 1, phase: 0 }] };
  const points = sourcePoints(fast);
  assert.ok(points.length >= 24 * 200 + 1);
  assert.ok(points.some(([, y]) => y > 0.99));
  assert.ok(points.some(([, y]) => y < -0.99));
});

test('constant, line, cubic and degree-100 sources use the entered coefficients', () => {
  for (const [coefficients, expected] of [
    [[0], [0, 0, 0]], [[2], [2, 2, 2]], [[1, 2], [-1, 1, 3]], [[1, -2, 0, 3], [0, 1, 2]],
  ]) {
    const source = { type: 'polynomial', coefficients };
    assert.deepEqual([-1, 0, 1].map(x => sourceValue(x, source)), expected);
    assert.deepEqual(sourcePoints(source).filter(([x]) => [-1, 0, 1].includes(x)).map(([, y]) => y), expected);
  }
  const high = { type: 'polynomial', coefficients: [...Array(100).fill(0), 1] };
  assert.equal(sourceValue(0.5, high), 0.5 ** 100);
});

test('recorded source parameters reproduce the preview and survive repeated measurements', () => {
  const source = { type: 'polynomial', coefficients: [1, -2, 0, 3] };
  const record = JSON.stringify(source);
  const preview = sourcePoints(source);
  for (const overrides of [{}, { scale: 0.8 }, { seed: 42, coverage: 'clustered', split: 'edge' }]) {
    generate({ ...settings, ...overrides, source });
    const clean = generate({ ...settings, ...overrides, source, scale: 0 });
    for (const [x, y] of [...clean.training, ...clean.test]) {
      assert.ok(Math.abs(y - (1 - 2 * x + 3 * x ** 3)) < 1e-14);
    }
  }
  assert.equal(JSON.stringify(source), record);
  assert.deepEqual(sourcePoints(JSON.parse(record)), preview);
});

test('small source coefficients retain their units during fitting and held-out scoring', () => {
  const source = { type: 'polynomial', coefficients: [0, 2e-80] };
  const sample = generate({ ...settings, source, noise: 'none', scale: 0 });
  fitModels({ ...sample, degrees: [1] }, fit => {
    assert.ok(Math.abs(fit.curve.at(-1)[1] / 2e-80 - 1) < 1e-14);
    assert.ok(fit.testMse < 1e-188);
  });
  fitModels({ training: [[0, 0]], test: [[1, 1e-157]], degrees: [0] }, fit => {
    assert.equal(fit.trainingMse, 0);
    assert.equal(fit.testMse, 1e-314);
  });
});
