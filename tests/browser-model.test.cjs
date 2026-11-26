const assert = require('node:assert/strict');
const test = require('node:test');
const { generate, fitModels } = require('../web/model.js').createModel();

function fit(training, testSample, degrees) {
  const results = [];
  fitModels({ training, test: testSample, degrees }, row => results.push(row));
  return results;
}

test('the browser fit reproduces the hand exercise for both held-out samples', () => {
  const training = [[-1, 3], [0, 0], [1, 3]];
  const degrees = [0, 1, 2];
  const original = fit(training, [[-2, 12], [2, 12]], degrees);
  const revised = fit(training, [[-2, 2], [2, 2]], degrees);

  assert.deepEqual(original.map(row => row.degree), degrees);
  original.forEach((row, degree) => {
    const updated = revised[degree];
    assert.deepEqual(row.curve, updated.curve);
    assert.equal(row.trainingMse, updated.trainingMse);
    assert.ok(Math.abs(row.trainingMse - [2, 2, 0][degree]) < 1e-12);
    assert.ok(Math.abs(row.testMse - [100, 100, 0][degree]) < 1e-12);
    assert.ok(Math.abs(updated.testMse - [0, 0, 100][degree]) < 1e-12);
  });
  assert.deepEqual(original[2].curve[0], [-1, 3]);
});

test('a seeded random split and a band split assign every observation once', () => {
  const settings = {
    source: 'sine', coverage: 'uniform', noise: 'gaussian', scale: 0.2,
    count: 100, seed: 23, split: 'random', fraction: 20,
  };
  const sample = generate(settings);
  assert.deepEqual(sample, generate(settings));
  assert.equal(sample.training.length, 80);
  assert.equal(sample.test.length, 20);

  const band = generate({ ...settings, split: 'middle' });
  assert.deepEqual(
    [...band.training, ...band.test].sort(),
    [...sample.training, ...sample.test].sort(),
  );
  assert.ok(band.training.every(([x]) => Math.abs(x) > 0.24));
  assert.ok(band.test.length && band.test.every(([x]) => Math.abs(x) <= 0.24));

  const gap = generate({ ...settings, coverage: 'gap', split: 'middle' });
  assert.ok(gap.training.every(([x]) => Math.abs(x) >= 0.25));
  assert.equal(gap.test.length, 0);
});

test('changing Gaussian noise regenerates responses on the same seeded split', () => {
  const settings = {
    source: 'sine', coverage: 'uniform', noise: 'gaussian', scale: 0.2,
    count: 80, seed: 23, split: 'random', fraction: 30,
  };
  const before = generate(settings);
  const after = generate({ ...settings, scale: 0.5 });
  for (const role of ['training', 'test']) {
    assert.deepEqual(after[role].map(([x]) => x), before[role].map(([x]) => x));
    assert.notDeepEqual(after[role].map(([, y]) => y), before[role].map(([, y]) => y));
  }
  for (const scale of [-1, 11, NaN]) {
    assert.throws(() => generate({ ...settings, scale }), /noise value/);
  }
});

test('degree 100 reproduces a cubic on an exactly representable training grid', () => {
  const cubic = x => x * x * x - 3 * x + 2;
  const training = Array.from({ length: 129 }, (_, i) => {
    const x = i / 64 - 1;
    return [x, cubic(x)];
  });
  const heldOut = 1 / 128;
  const [row] = fit(training, [[heldOut, cubic(heldOut)]], [100]);
  assert.ok(row.trainingMse < 1e-40);
  assert.ok(row.testMse < 1e-40);
  assert.ok(row.curve.every(([x, y]) => Math.abs(y - cubic(x)) < 1e-12));
});
