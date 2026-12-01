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

test('all missing patterns filter the same original readings and None restores every value', () => {
  const { observations: full } = model.measure(settings);
  const original = structuredClone(full);
  assert.equal(full.length, settings.count);
  assert.notDeepEqual(full, model.measure({ ...settings, seed: 24 }).observations);
  for (const [missing, count] of [['none', 0], ['edges', 2], ['center', 1], ['three', 3], ['ten', 10]]) {
    const sample = model.applyMissingData(full, missing);
    const { observations, regions } = sample;
    assert.equal(regions.length, count);
    const retained = full.filter(([x]) => !regions.some(region => inside(x, region)));
    assert.deepEqual(observations, retained);
    observations.forEach((point, i) => assert.equal(point, retained[i]));
    if (count) assert.ok(observations.length < full.length);
    assert.equal(full.length - observations.length, count ? 100 : 0);
    assert.ok(observations.every(([x, y]) => Math.abs(x) <= 1 && Number.isFinite(y) && !regions.some(r => inside(x, r))));
    assert.deepEqual(sample, model.applyMissingData(full, missing));
    const grid = model.gapReference(settings.source, regions);
    assert.equal(grid.length, count ? 600 : 0);
    for (const [x, y] of grid) {
      assert.ok(regions.some(([a, b]) => a < x && x < b));
      assert.equal(y, model.sourceValue(x, settings.source));
    }
  }
  assert.deepEqual(model.applyMissingData(full, 'none').observations, original);
  assert.deepEqual(full, original);
  const bounds = [[-0.25, 30], [0, 40], [0.25, 50], [0.26, 60]];
  assert.deepEqual(model.applyMissingData(bounds, 'center').observations, bounds);
  assert.deepEqual(model.applyMissingData(bounds, 'center', 25).observations, [bounds[0], bounds[2], bounds[3]]);
});

test('all region patterns remove the same rounded number of readings at adjustable percentages', () => {
  for (const n of [4, 17, 80, 300]) {
    const full = model.measure({ ...settings, count: n }).observations;
    for (const percent of [0, 0.25, 10, 20, 25, 35, 75.5, 99, 100]) {
      for (const pattern of ['edges', 'center', 'three', 'ten']) {
        const { observations, regions } = model.applyMissingData(full, pattern, percent);
        assert.equal(n - observations.length, Math.round(n * percent / 100));
        assert.deepEqual(observations, full.filter(([x]) => !regions.some(band => inside(x, band))));
        assert.ok(regions.every(([a, b], i) => -1 <= a && a < b && b <= 1 && (!i || regions[i - 1][1] < a)));
        assert.equal(model.gapReference('sine', regions).length, regions.length ? 600 : 0);
      }
    }
  }
  const grid = model.gapReference('sine', [[-1, -0.5], [0.5, 0.75]]);
  assert.equal(grid.filter(([x]) => x < 0).length, 400);
});

test('multi-region holdouts use available readings, preserve masking, and mark every held-out interval', () => {
  const full = model.measure({ ...settings, count: 100 }).observations;
  const { observations } = model.applyMissingData(full, 'center');
  assert.equal(observations.length, 90);
  for (const method of ['three', 'ten']) {
    const split = model.splitObservations(observations, { split: method, fraction: 30 });
    assert.equal(split.bands.length, method === 'three' ? 3 : 10);
    assert.equal(split.test.length, 27);
    assert.equal(split.training.length, 63);
    assert.deepEqual(split.test, observations.filter(([x]) => split.bands.some(band => inside(x, band))));
    assert.ok(split.training.every(([x]) => !split.bands.some(band => inside(x, band))));
    for (const fraction of [1, 99]) {
      const small = model.splitObservations(observations.slice(0, 2), { split: method, fraction });
      assert.equal(small.training.length, 1);
      assert.equal(small.test.length, 1);
    }
  }
});

test('random and regional splits reuse every measured point and preserve its order in the original sample', () => {
  const { observations } = model.applyMissingData(model.measure(settings).observations, 'center');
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
    } else assert.equal(test.length, Math.round(0.3 * original.length));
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
  const full = model.measure({ ...settings, source, scale: 0 });
  const { observations, regions } = model.applyMissingData(full.observations, 'center');
  const split = model.splitObservations(observations, { split: 'region', band: regions[0] });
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

test('regional percentage sizes select the requested share of available readings or x width', () => {
  const full = model.measure(settings).observations;
  for (const pattern of ['none', 'edges', 'center', 'three', 'ten']) {
    const { observations } = model.applyMissingData(full, pattern);
    const xs = observations.map(([x]) => x).sort((a, b) => a - b);
    for (const percent of [1, 25, 35, 100]) {
      for (const current of [[-1, -0.8], [-0.25, 0.25], [0.9, 1]]) {
        const band = model.bandForPercentage(xs, current, percent, 'readings');
        const split = model.splitObservations(observations, { split: 'region', band });
        assert.equal(split.test.length, Math.round(xs.length * percent / 100));
        const [left, right] = model.bandForPercentage(xs, current, percent, 'width');
        assert.ok(-1 <= left && right <= 1);
        assert.ok(Math.abs((right - left) * 50 - percent) < 1e-9);
      }
    }
  }
});

test('tied x positions stay together and small remaining samples have defined split behavior', () => {
  const xs = [-0.6, -0.6, 0, 0, 0, 0.3, 0.3, 0.3];
  const tied = xs.map((x, i) => [x, i]);
  const band = model.bandForPercentage(xs, [-0.8, -0.2], 25, 'readings');
  assert.deepEqual(model.splitObservations(tied, { split: 'region', band }).test, tied.slice(0, 2));
  const same = Array(4).fill([0, 2]);
  assert.deepEqual(model.applyMissingData(same, 'center', 25).observations, same);
  const { observations } = model.applyMissingData(same, 'center', 100);
  assert.deepEqual(observations, []);
  assert.throws(() => model.splitObservations(observations, { split: 'random', fraction: 30 }), /two available/);
  assert.throws(() => model.bandForPercentage([], [-1, 1], 35, 'readings'), /no available/);
  const allTied = model.bandForPercentage(same.map(([x]) => x), [-0.1, 0.1], 25, 'readings');
  assert.equal(model.splitObservations(same, { split: 'region', band: allTied }).test.length, same.length);
});

test('median distance uses the nearest training x, including ties and empty sets', () => {
  const points = xs => xs.map(x => [x, 0]);
  assert.equal(model.medianTrainingDistance(points([1, -1]), points([0.75, -0.5])), 0.375);
  assert.equal(model.medianTrainingDistance(points([-1, 0, 0, 1]), points([-0.5, 0, 0.5])), 0.5);
  assert.equal(model.medianTrainingDistance(points([1]), []), null);
  assert.equal(model.medianTrainingDistance([], points([1])), null);
});
