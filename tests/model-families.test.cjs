const assert = require('node:assert/strict');
const test = require('node:test');
const { createCurveModels } = require('../web/curve-models.js');
const { generateSeries, compareForecasts } = require('../web/forecast-models.js');
const { generate, randomSequence, sourceValue } = require('../web/model.js').createModel();
const { fitCurveModels } = createCurveModels();

function fit(options) {
  const results = [];
  fitCurveModels(options, row => results.push(row));
  return results;
}

test('the natural spline reproduces a cubic spline with linear tails', () => {
  // Boundary knots at ±0.5, with one interior knot at zero.
  function signal(x) {
    const a = Math.abs(x);
    return a >= 0.5 ? 1 - 3 * (a - 0.5) : 2 - 6 * a * a + 4 * a ** 3;
  }
  const training = Array.from({ length: 41 }, (_, i) => {
    const x = i / 40 - 0.5;
    return [x, signal(x)];
  });
  const heldOut = [-1, -0.6, 0.65, 1].map(x => [x, signal(x)]);
  const [model] = fit({ training, test: heldOut, levels: [1], family: 'spline' });
  assert.equal(model.parameters, 3);
  assert.ok(model.curve.every(([x, y]) => Math.abs(y - signal(x)) < 1e-12));
  assert.ok(model.testMse < 1e-24);
});

test('a 300-observation spline sweep fits up to the training sample limit', () => {
  const { training, test: heldOut } = generate({
    count: 300, seed: 23, coverage: 'uniform', source: 'sine',
    noise: 'gaussian', scale: 0.2, split: 'random', fraction: 30,
  });
  const maxKnots = new Set(training.map(([x]) => x)).size - 2;
  assert.equal(maxKnots, 208);
  const models = fit({
    training, test: heldOut, family: 'spline',
    levels: Array.from({ length: maxKnots + 2 }, (_, i) => i - 1),
  });
  const interpolating = models.at(-1);
  assert.equal(models.length, 210);
  assert.equal(interpolating.level, 208);
  assert.equal(interpolating.parameters, 210);
  assert.ok(interpolating.trainingMse < 1e-24);
  assert.ok(Number.isFinite(interpolating.testMse));
  assert.throws(() => fit({
    training: [...training, training[0]], test: heldOut, family: 'spline', levels: [209],
  }), /at most 208 interior knots with 210 distinct training x values/);
});

test('the sine source is recovered at the matching period', () => {
  const points = Array.from({ length: 81 }, (_, i) => {
    const x = i / 40 - 1;
    return [x, sourceValue(x, 'sine')];
  });
  const settings = {
    training: points.slice(0, 68), test: points.slice(68), levels: [0, 5], family: 'trigonometric',
  };
  const exact = fit({ ...settings, period: 2 });
  const incorrect = fit({ ...settings, period: 1 });
  assert.equal(exact[1].parameters, 11);
  assert.ok(exact[1].testMse < 1e-24);
  assert.ok(incorrect[1].testMse > 0.01);
});

test('a two-leaf tree identifies a single step', () => {
  const [baseline, tree] = fit({
    training: [[-1, -1], [-0.2, -1], [0.2, 2], [1, 2]],
    test: [[-0.8, -1], [0.8, 2]], levels: [1, 2], family: 'tree',
  });
  assert.equal(baseline.testMse, 2.25);
  assert.equal(tree.parameters, 2);
  assert.equal(tree.trainingMse, 0);
  assert.equal(tree.testMse, 0);
  assert.deepEqual(tree.curve.filter(([x]) => x === 0), [[0, -1], [0, 2]]);
});

test('forecasts use only training values at a fixed cutoff', () => {
  const settings = { count: 115, phi: 0.8, theta: 0.5, scale: 1 };
  const series = generateSeries(settings, randomSequence(23));
  assert.deepEqual(generateSeries({ ...settings, count: 100 }, randomSequence(23)), series.slice(0, 100));
  const training = series.slice(0, 100);
  const testSample = series.slice(100);
  const models = compareForecasts(training, testSample);
  const revised = compareForecasts(training, testSample.map(y => y + 20));
  assert.deepEqual(models.map(model => model.name), ['Training mean', 'Last observation', 'AR(1)', 'ARMA(1,1)']);
  for (const [i, { forecast, trainingMse, testMse }] of models.entries()) {
    assert.deepEqual(forecast, revised[i].forecast);
    assert.equal(trainingMse, revised[i].trainingMse);
    assert.notEqual(testMse, revised[i].testMse);
  }
  const phi = models[2].phi;
  assert.equal(models[2].theta, 0);
  const [a, b, c] = models[2].forecast;
  assert.ok(Math.abs((c - b) - phi * (b - a)) < 1e-12);
  assert.ok(models[3].trainingMse < models[2].trainingMse);
  assert.ok(models[3].testMse > models[2].testMse);
});
