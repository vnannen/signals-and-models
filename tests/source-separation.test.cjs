const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../web/model.js').createModel();
const { measure, pca, correlation } = require('../web/separation-model.js');

const settings = { sensorCount: 4, count: 256, power: 1, noise: 'none', scale: 0.2, seed: 23 };
const sources = ['sine', 'step'].map(type => model.sourcePreset(type));

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' differs from ' + expected);
}

test('ring measurements share a time grid and use replayable per-sensor noise', () => {
  const clean = measure(model, sources, settings);
  assert.deepEqual(clean.measured, clean.clean);
  assert.equal(clean.time[0], 0);
  assert.equal(clean.time.at(-1), 10);
  near(clean.weights[0][0], 2);
  near(clean.weights[0][1], 2 / 3);
  const inverseSquare = measure(model, sources, { ...settings, power: 2 });
  near(inverseSquare.weights[0][0], 4);
  const draw = { ...settings, noise: 'gaussian' };
  const a = measure(model, sources, draw);
  const b = measure(model, sources, { ...draw, seed: 24 });
  assert.deepEqual(measure(model, sources, draw), a);
  assert.deepEqual(a.truth, b.truth);
  assert.deepEqual(a.clean, b.clean);
  assert.notDeepEqual(a.measured[0], b.measured[0]);
  assert.notDeepEqual(a.measured[1], a.measured[3]);
  for (const i of [0, 70, 255]) {
    near(clean.clean[2][i], clean.weights[2][0] * clean.truth[0][i] + clean.weights[2][1] * clean.truth[1][i]);
  }
});

test('one active source has rank one and the default noiseless exercise has rank two', () => {
  const one = measure(model, sources.slice(0, 1), settings);
  const pcs = pca(one.measured);
  near(pcs[0].share, 1);
  near(Math.abs(correlation(pcs[0].scores, one.truth[0])), 1);
  assert.ok(pcs.slice(1).every(pc => pc.share === 0 && correlation(pc.scores, one.truth[0]) === null));
  assert.equal(pca(measure(model, sources, settings).measured).filter(pc => pc.share > 0).length, 2);
});

test('the 90/10 reference mixes both sources and preserves sign and offsets', () => {
  const s1 = [1, 1, -1, -1], s2 = [1, -1, 1, -1];
  const x = [s1.map((v, i) => 12 + v + 0.5 * s2[i]), s2.map((v, i) => -7 + v + 0.5 * s1[i])];
  const pcs = pca(x);
  near(pcs[0].share, 0.9);
  near(pcs[1].share, 0.1);
  near(pcs[0].eigenvalue, 3);
  near(pcs[1].eigenvalue, 1 / 3);
  for (const source of [s1, s2]) {
    near(Math.abs(correlation(pcs[0].scores, source)), Math.SQRT1_2);
    near(correlation(pcs[0].scores.map(v => -v), source), -correlation(pcs[0].scores, source));
  }
  near(correlation(pcs[0].scores, pcs[1].scores), 0);
});

test('PCA reconstructs an eight-sensor draw and handles a flat recording', () => {
  assert.deepEqual(pca([[7, 7, 7], [2, 2, 2]]), []);
  assert.equal(correlation([2, 2, 2], [1, 2, 3]), null);
  const columns = measure(model, sources, { ...settings, sensorCount: 8, noise: 'uniform' }).measured;
  const pcs = pca(columns);
  near(pcs.reduce((sum, pc) => sum + pc.share, 0), 1);
  columns.forEach((column, j) => {
    const mean = column.reduce((a, b) => a + b) / column.length;
    for (const i of [0, 12, 100, 255]) {
      near(pcs.reduce((sum, pc) => sum + pc.scores[i] * pc.weights[j], mean), column[i]);
    }
  });
  assert.throws(() => pca([[1, 2], [3]]));
  assert.throws(() => measure(model, sources, { ...settings, sensorCount: 9 }));
});
