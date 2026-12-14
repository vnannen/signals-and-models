const assert = require('node:assert/strict');
const test = require('node:test');
const { createModel } = require('../web/model.js');
const { createBiasVariance } = require('../web/bias-variance-model.js');

test('50 fresh samples reproduce the Lesson 9 means, prediction spreads and clipped counts', () => {
  const experiment = createBiasVariance(createModel());
  assert.equal(experiment.source.length, 401);
  assert.equal(experiment.source[150][1].toFixed(3), '-0.918');
  for (const [degree, mean, sd, clipped] of [[3, '-0.109', '0.220', 0], [12, '-0.818', '1.019', 24]]) {
    const result = experiment.compare(degree, 50);
    assert.equal(result.degree, degree);
    assert.equal(result.curves.length, 50);
    assert.ok(result.curves.every(curve => curve.length === 401 &&
      curve.every(([x, y], i) => x === experiment.source[i][0] && Number.isFinite(y))));
    assert.equal(result.mean[150][0], -0.25);
    assert.equal(result.mean[150][1].toFixed(3), mean);
    assert.equal(result.spread[390][0], 0.95);
    assert.equal(result.spread[390][1].toFixed(3), sd);
    assert.equal(result.clippedCount, clipped);
  }
});

test('changing degrees and sample counts reuses the same 56 training readings and fit prefixes', () => {
  const model = createModel();
  const samples = [];
  const used = new Map();
  const experiment = createBiasVariance({
    ...model,
    generate(settings) {
      assert.equal(settings.seed, 1000 + samples.length);
      const sample = model.generate(settings);
      assert.equal(sample.training.length, 56);
      assert.equal(sample.test.length, 24);
      samples.push(sample.training);
      return sample;
    },
    fitModels(job, onFit) {
      const [degree] = job.degrees;
      const index = used.get(degree) ?? 0;
      assert.equal(job.training, samples[index]);
      assert.deepEqual(job.test, []);
      used.set(degree, index + 1);
      model.fitModels(job, onFit);
    },
  });
  const first = experiment.compare(3, 1);
  assert.deepEqual(first.mean, first.curves[0]);
  assert.ok(first.spread.every(([, y]) => y === 0));
  const ten = experiment.compare(3, 10);
  experiment.compare(0, 10);
  const fifty = experiment.compare(3, 50);
  assert.equal(fifty.curves[0], first.curves[0]);
  assert.ok(ten.curves.every((curve, i) => curve === fifty.curves[i]));
  assert.deepEqual(experiment.compare(3, 1), first);
  assert.equal(samples.length, 50);
  assert.deepEqual([...used], [[3, 50], [0, 10]]);
});

test('large predictions stay in the pointwise mean and population standard deviation', () => {
  const result = createBiasVariance(createModel()).compare(20, 50);
  const predictions = result.curves.map(curve => curve[400][1]);
  const mean = predictions.reduce((a, b) => a + b) / 50;
  assert.ok(mean > 2.5);
  assert.deepEqual(result.mean[400], [1, mean]);
  const sd = Math.hypot(...predictions.map(y => y - mean)) / Math.sqrt(50);
  assert.ok(Math.abs(result.spread[400][1] - sd) < 1e-9);
});

test('only whole degrees from 0 to 20 and the three classroom sample counts are valid', () => {
  const experiment = createBiasVariance(createModel());
  for (const degree of [-1, 0.5, 21, NaN]) assert.throws(() => experiment.compare(degree, 1), RangeError);
  for (const count of [0, 9, 51, NaN]) assert.throws(() => experiment.compare(3, count), RangeError);
});
