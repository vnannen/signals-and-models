const assert = require('node:assert/strict');
const test = require('node:test');
const model = require('../web/model.js').createModel();
const { fitCurveModels } = require('../web/curve-models.js').createCurveModels();

const settings = { source: 'sine', count: 1000, seed: 23, noise: 'gaussian', scale: 0.2 };
const inside = (x, [from, to]) => x >= from && x <= to;

test('a fresh seed fits six digits and retries collisions with earlier draws', () => {
  const used = new Set([0, 999999]);
  const draws = [0, 0.9999999, 0.0000235];
  assert.equal(model.freshSeed(used, () => draws.shift()), 23);
  assert.equal(model.freshSeed(new Set(), () => 0), 0);
  assert.equal(model.freshSeed(new Set(), () => 0.9999999), 999999);
});

test('each missing pattern yields the requested count and excludes every gap before measuring', () => {
  for (const [missing, count] of [['none', 0], ['edges', 2], ['center', 1], ['three', 3], ['ten', 10]]) {
    const sample = model.measure({ ...settings, missing });
    const { observations, regions } = sample;
    assert.equal(regions.length, count);
    assert.equal(observations.length, settings.count);
    const width = regions.reduce((sum, [a, b]) => sum + b - a, 0);
    assert.ok(Math.abs(width - (count ? 0.5 : 0)) < 1e-14);
    assert.ok(observations.every(([x, y]) => Math.abs(x) <= 1 && Number.isFinite(y) && !regions.some(r => inside(x, r))));
    assert.deepEqual(sample, model.measure({ ...settings, missing }));
    assert.notDeepEqual(observations, model.measure({ ...settings, missing, seed: 24 }).observations);
    const grid = model.gapReference(settings.source, regions);
    assert.equal(grid.length, count ? 600 : 0);
    for (const [x, y] of grid) {
      assert.ok(regions.some(([a, b]) => a < x && x < b));
      assert.equal(y, model.sourceValue(x, settings.source));
    }
  }
});

test('random and regional splits reuse every measured point and preserve its order in the original sample', () => {
  const { observations } = model.measure({ ...settings, missing: 'center' });
  const original = observations.slice();
  const random = { seed: 23, split: 'random', fraction: 30 };
  const regional = { split: 'region', band: [0.2, 0.75] };
  for (const recipe of [random, regional]) {
    const { training, test } = model.splitObservations(observations, recipe);
    assert.equal(new Set([...training, ...test]).size, original.length);
    const all = new Set([...training, ...test]);
    assert.ok(original.every(point => all.has(point)));
    if (recipe === regional) {
      assert.ok(training.every(([x]) => !inside(x, regional.band)));
      assert.ok(test.every(([x]) => inside(x, regional.band)));
    } else assert.equal(test.length, 300);
  }
  assert.deepEqual(observations, original);
  assert.deepEqual(model.splitObservations(observations, random), model.splitObservations(original, random));
  const allHeld = model.splitObservations(observations, { split: 'region', band: [-1, 1] });
  assert.equal(allHeld.training.length, 0);
  assert.equal(allHeld.test.length, original.length);
  assert.throws(() => model.splitObservations(observations, { split: 'region', band: [0.7, -0.5] }), /smaller x/);
});

test('all four families fit without test readings and score the clean gaps independently', () => {
  const source = { type: 'polynomial', coefficients: [2] };
  const { observations, regions } = model.measure({ ...settings, source, missing: 'center', scale: 0 });
  const split = model.splitObservations(observations, { split: 'region', band: [-0.25, 0.25] });
  const targets = model.gapReference(source, regions);
  assert.equal(split.test.length, 0);
  const fit = (family, test, gapTargets) => {
    const rows = [];
    const input = { training: split.training, test, gapTargets, family, period: 2 };
    if (family === 'polynomial') model.fitModels({ ...input, degrees: [2] }, row => rows.push(row));
    else fitCurveModels({ ...input, levels: [1] }, row => rows.push(row));
    return rows[0];
  };
  for (const family of ['polynomial', 'spline', 'trigonometric', 'tree']) {
    const original = fit(family, [], targets);
    assert.equal(original.testMse, null);
    assert.ok(original.gapMse < 1e-20);
    const changed = fit(family, [[0, 9]], targets.map(([x, y]) => [x, y + 3]));
    assert.deepEqual(changed.curve, original.curve);
    assert.equal(changed.trainingMse, original.trainingMse);
    assert.ok(Math.abs(changed.testMse - 49) < 1e-10);
    assert.ok(Math.abs(changed.gapMse - 9) < 1e-10);
    assert.equal(fit(family, [[0, 7]], []).gapMse, null);
  }
});

test('median distance uses the nearest training x, including ties and empty sets', () => {
  const points = xs => xs.map(x => [x, 0]);
  assert.equal(model.medianTrainingDistance(points([1, -1]), points([0.75, -0.5])), 0.375);
  assert.equal(model.medianTrainingDistance(points([-1, 0, 0, 1]), points([-0.5, 0, 0.5])), 0.5);
  assert.equal(model.medianTrainingDistance(points([1]), []), null);
  assert.equal(model.medianTrainingDistance([], points([1])), null);
});
