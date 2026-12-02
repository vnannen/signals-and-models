const test = require('node:test');
const assert = require('node:assert/strict');
const { createInterpolator } = require('../web/interpolation.js');
const { createCurveModels } = require('../web/curve-models.js');
const { createModel } = require('../web/model.js');
const { rankFits, scoreRange } = require('../web/score-view.js');

const sample = [[0, 0], [1, 6], [2, 0], [6, 4]];
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) <= tol, a + ' versus ' + b);

test('the two box orders give different, hand-calculable values in the same gap', () => {
  const model = createInterpolator(sample);
  const raw = model.atWidth(0, 'none', 'before');
  sample.forEach(([x, y]) => near(raw(x), y));
  near(raw(4), 2);
  near(model.atWidth(2, 'box', 'before')(4), 3.5);
  near(model.atWidth(2, 'box', 'after')(4), 2);
  near(model.atWidth(2, 'box', 'after')(1), 3);
  near(model.atWidth(2, 'box', 'after')(0), 3);
});

test('both kernels normalize at boundaries and skip any x beyond the training span', () => {
  const model = createInterpolator([[2, 7], [0, 7], [3, 7]]);
  for (const kernel of ['box', 'gaussian']) {
    for (const order of ['before', 'after']) {
      const curve = model.atWidth(0.35, kernel, order);
      for (const x of [0, 0.02, 0.6, 1.99, 2.98, 3]) near(curve(x), 7);
      assert.equal(curve(-0.02), null);
      assert.equal(curve(3.02), null);
    }
  }
  assert.throws(() => createInterpolator([[1, 0], [1, 2]]), /two distinct/);
});

test('Gaussian sigma weights measured readings before interpolation and physical distance afterwards', () => {
  const model = createInterpolator(sample);
  const s = 0.7;
  const before = model.atWidth(s, 'gaussian', 'before');
  const weights = sample.map(([x]) => Math.exp(-0.5 * ((x - 1) / s) ** 2));
  near(before(1), weights.reduce((sum, w, i) => sum + w * sample[i][1], 0) / weights.reduce((a, b) => a + b));
  const raw = model.atWidth(0, 'none', 'before');
  const after = model.atWidth(s, 'gaussian', 'after');
  for (const center of [0, 1, 1.8, 4, 5.99]) {
    let sum = 0, mass = 0;
    for (let i = 0; i < 30000; i++) {
      const x = 6 * (i + 0.5) / 30000, w = Math.exp(-0.5 * ((x - center) / s) ** 2);
      sum += w * raw(x);
      mass += w;
    }
    near(after(center), sum / mass, 2e-6);
  }
  const duplicates = createInterpolator([[0, 0], [0, 6], [1, 6], [2, 0]]);
  near(duplicates.atWidth(0, 'none', 'before')(0), 3);
  near(duplicates.atWidth(2, 'box', 'before')(0), 4);
});

test('held-out responses and the clean evaluation target never shape the interpolation fit', () => {
  const { fitCurveModels } = createCurveModels();
  for (const smoothing of ['box', 'gaussian']) {
    for (const order of ['before', 'after']) {
      function run(test, gapTargets) {
        const fits = [];
        fitCurveModels({ training: sample, test, gapTargets, family: 'interpolation', smoothing, order, levels: [0, 0.2, 0.4] }, fit => fits.push(fit));
        return fits;
      }
      const a = run([[-1, 0], [1.5, 0], [7, 0]], [[6.5, 1]]);
      const b = run([[-1, 100], [1.5, 100], [7, 100]], [[4, 100]]);
      for (let i = 0; i < a.length; i++) {
        assert.deepEqual(a[i].curve, b[i].curve);
        assert.equal(a[i].trainingMse, b[i].trainingMse);
        assert.equal(a[i].testScored, 1);
        assert.notEqual(a[i].testMse, b[i].testMse);
        assert.equal(a[i].gapMse, null);
        assert.equal(a[i].sourceScored, 0);
        assert.equal(b[i].sourceScored, 1);
      }
    }
  }
});

test('whole-curve and gap scores for a training mean use their own uniform clean targets', () => {
  const model = createModel();
  const source = {type: 'polynomial', coefficients: [0, 1]};
  const training = [[-0.8, 1], [0.8, -1]], test = [[0, 3]];
  const run = regions => {
    const targets = model.gapReference(source, regions);
    assert.equal(targets.length, 600);
    let result;
    model.fitModels({ training, test, gapTargets: targets, degrees: [0] }, fit => { result = fit; });
    return result;
  };
  const full = run([[-1, 1]]), gap = run([[-0.25, 0.25]]);
  assert.deepEqual(full.curve, gap.curve);
  assert.equal(full.testMse, 9);
  near(full.gapMse, (1 - 1 / 600 ** 2) / 3);
  near(gap.gapMse, full.gapMse / 16);
});

test('rank up to five finite errors before rounding, breaking exact ties by level', () => {
  const fits = [2, 1.00002, 1.00001, null, 0, Infinity, 4, 1.00002].map((mse, level) => ({level, mse}));
  assert.deepEqual([...rankFits(fits, 'mse')], [[4, 1], [2, 2], [1, 3], [7, 4], [0, 5]]);
  assert.equal(rankFits(fits.slice(0, 2), 'mse').size, 2);
});

test('trim either tail by distance from the starting score in the displayed scale', () => {
  const scores = [10, 9.5, 9.8, 10.1, 10.4, 9, 10.2, 11, 0.00001, 1000000, null];
  for (const log of [true, false]) {
    const range = scoreRange(scores, 20, log, 10);
    assert.deepEqual([range.below, range.above], [1, 1]);
    near((range.low + range.high) / 2, range.transform(10));
    assert.equal(range.side(0.00001), -1);
    assert.equal(range.side(1000000), 1);
    assert.equal(range.side(9.8), 0);
    const full = scoreRange([10.01, 10.08, 10.03], 0, log, 10.01);
    const used = (full.transform(10.08) - full.transform(10.01)) / (full.high - full.low);
    assert.ok(used > 0.9 && used < 1);
    const down = scoreRange([10, 9.98, 9.96, 9.94, 1], 20, log, 10);
    assert.equal(down.high, down.transform(10));
    const up = scoreRange([1, 2, 3, 5, 1000], 20, log, 1);
    assert.equal(up.low, up.transform(1));
    for (const values of [[], [0, 0], [4, 4], [0, 0, Number.MIN_VALUE]]) {
      const view = scoreRange(values, 50, log);
      assert.ok(Number.isFinite(view.low) && Number.isFinite(view.high) && view.low < view.high);
    }
  }
});
