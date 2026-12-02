const assert = require('node:assert/strict');
const test = require('node:test');
const { createModel } = require('../web/model.js');
const { parseExperimentSettings } = require('../web/curve-settings.js');
const { medianOutliers, smoothErrorSeries } = require('../web/score-view.js');
const engine = createModel();

test('outliers use absolute y deviation from the median, round once and keep the original draw', () => {
  const values = [-100, 13, 12, 14, 11, 12, 1000, 11, 13, 14];
  const sample = values.map((y, x) => [x, y]);
  const view = medianOutliers(sample, 10), fit = medianOutliers(sample, 20);
  assert.equal(view.median, 12.5);
  assert.deepEqual([...view.excluded], [sample[6]]);
  assert.deepEqual([...fit.excluded], [sample[6], sample[0]]);
  assert.deepEqual(fit.retained, sample.filter((_, i) => i !== 0 && i !== 6));
  assert.equal(medianOutliers(sample, 5).excluded.size, 1);
  assert.equal(medianOutliers(sample, 100).retained.length, 0);
  assert.deepEqual(medianOutliers(sample, 0).retained, sample);
  const tied = [[1, 0], [2, 1], [3, 1], [4, 2]];
  assert.deepEqual([...medianOutliers(tied, 25).excluded], [tied[0]]);
});

test('three-model lines keep endpoints, leave gaps open and preserve raw scores', () => {
  const values = [3, 0, 6, null, 2, 7, 0, Infinity];
  assert.deepEqual(smoothErrorSeries(values), [3, 3, 6, null, 2, 3, 0, Infinity]);
  assert.deepEqual(values, [3, 0, 6, null, 2, 7, 0, Infinity]);
  assert.deepEqual(smoothErrorSeries([2, 100]), [2, 100]);
  assert.deepEqual(smoothErrorSeries([0, 0, 0]), [0, 0, 0]);
  assert.equal(smoothErrorSeries(Array(3).fill(Number.MAX_VALUE))[1], Number.MAX_VALUE);
});

function recipe(type, shape) {
  return {format: 'signals-and-models', version: 2, exercise: 'missing-data',
    source: engine.sourcePreset(type, shape), sourceParameterSeed: 0,
    measurement: {count: 100, noise: 'cauchy', scale: 0.5, seed: 0},
    missingData: {pattern: 'three', percent: 18}, split: {method: 'region', from: -0.5, to: 0.25},
    model: {family: 'polynomial', maximum: 20, ignoreOutliers: true, outlierPercent: 5},
    view: {selectedLevel: 3, smoothErrors:true, revealTest: true, revealSource: true, logMse: false, trimPercent: 20, includeFullFit: false, compressOutliers: true}};
}

test('the portable recipe reproduces every supported source family and preserves seed zero', () => {
  for (const [family, shape] of [['sine'], ['polynomial'], ['step'], ['lorenz'], ['thom'], ['pendulum'], ['autoregression'],
    ['pulse','heartbeat'], ['pulse','blink'], ['burst','vibration'], ['burst','muscle']]) {
    const data = recipe(family, shape);
    const restored = parseExperimentSettings(JSON.stringify(data), engine);
    assert.deepEqual(engine.measure({...restored.measurement, source: restored.source}),
      engine.measure({...data.measurement, source: data.source}));
    assert.deepEqual(restored, data);
  }
});

test('older files replay their split and start with raw lines and unlocked seeds', () => {
  const data = recipe('step');
  data.split = {method:'random', testPercent:30};
  data.version = 1;
  delete data.view.smoothErrors;
  const parsed = parseExperimentSettings(JSON.stringify(data), engine);
  assert.equal(parsed.view.smoothErrors, false);
  assert.deepEqual(parsed.split, data.split);
  assert.deepEqual(parsed.measurement, data.measurement);
});

test('unsupported versions and invalid generator, mask, split and model settings are rejected', () => {
  for (const change of [r => r.version++, r => r.source.components[0].frequency = 5000,
    r => r.measurement.seed = -1, r => r.missingData.percent = 101, r => r.split.from = r.split.to,
    r => r.model.maximum = 101, r => r.model.outlierPercent = 105, r => r.view.logMse = 'true', r => r.view.smoothErrors = 1,
    r => r.measurement.fixedSeed = 'yes', r => r.split = {method:'random', testPercent:30, seed:-1},
    r => r.split = {method:'random', testPercent:30, fixedSeed:true}]) {
    const data = recipe('sine');
    change(data);
    assert.throws(() => parseExperimentSettings(JSON.stringify(data), engine));
  }
  assert.throws(() => parseExperimentSettings('this is not JSON', engine));
  const data = recipe('step');
  data.source.jumps[1].location = data.source.jumps[0].location;
  assert.throws(() => parseExperimentSettings(JSON.stringify(data), engine));
});
