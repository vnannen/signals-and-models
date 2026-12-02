const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../web/model.js').createModel();
const { measure, pca, correlation } = require('../web/separation-model.js');

const settings = { sensorCount: 4, count: 256, weighting: 'inverse', noise: 'none', scale: 0.2, seed: 23 };
const sources = ['sine', 'step'].map(type => model.sourcePreset(type));

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' differs from ' + expected);
}

test('ring measurements share a time grid and use replayable per-sensor noise', () => {
  const clean = measure(model, sources, settings);
  assert.deepEqual(clean.measured, clean.clean);
  assert.equal(clean.time[0], 0);
  assert.equal(clean.time.at(-1), 10);
  const nearDistance = Math.sqrt((5 / 4) ** 2 + (2 / 3) ** 2 - 2 * (5 / 4) * (2 / 3) * Math.cos(Math.PI / 8));
  near(clean.weights[0][0], 1 / nearDistance);
  const inverseSquare = measure(model, sources, { ...settings, weighting: 'inverse-square' });
  near(inverseSquare.weights[0][0], 1 / nearDistance ** 2);
  assert.deepEqual(inverseSquare.weights, measure(model, sources, { ...settings, weighting: undefined, power: 2 }).weights);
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

test('one active source has rank one and two noiseless sources have rank two', () => {
  const one = measure(model, sources.slice(0, 1), { ...settings, sensorCount: 3 });
  const pcs = pca(one.measured);
  near(pcs[0].share, 1);
  near(Math.abs(correlation(pcs[0].scores, one.truth[0])), 1);
  assert.ok(pcs.slice(1).every(pc => pc.share === 0 && correlation(pc.scores, one.truth[0]) === null));
  assert.equal(pca(measure(model, sources, settings).measured).filter(pc => pc.share > 0).length, 2);
});

test('the opening PCA assigns the step and sine to different components across fifty noise draws', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const record = measure(model, sources, { ...settings, weighting: 'linear', noise: 'gaussian', scale: 0.01, seed });
    const [pc1, pc2] = pca(record.measured);
    const [sine, step] = record.truth;
    for (const [component, target, other] of [[pc1, step, sine], [pc2, sine, step]]) {
      const match = Math.abs(correlation(component.scores, target));
      const cross = Math.abs(correlation(component.scores, other));
      assert.ok(match > 0.89 && cross < 0.45, 'opening source matches on measurement seed ' + seed);
    }
  }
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

test('PCA reconstructs a twelve-sensor draw and handles a flat recording', () => {
  assert.deepEqual(pca([[7, 7, 7], [2, 2, 2]]), []);
  assert.equal(correlation([2, 2, 2], [1, 2, 3]), null);
  const four = [...sources, model.sourcePreset('pulse'), model.sourcePreset('burst')];
  const columns = measure(model, four, { ...settings, sensorCount: 12, noise: 'uniform' }).measured;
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

test('every permitted ring staggers the sources and supports linear falloff through three sensors per source', () => {
  const available = [...sources, model.sourcePreset('pulse'), model.sourcePreset('burst')];
  for (let k = 1; k <= 4; k++) {
    const active = available.slice(0, k);
    for (let n = 1; n <= 3 * k; n++) {
      const ring = measure(model, active, { ...settings, count: 8, sensorCount: n, weighting: 'linear' });
      ring.sourcePositions.forEach((s, j) => {
        near(Math.hypot(s.x, s.y), 2 / 3);
        ring.sensorPositions.forEach((e, i) => {
          near(Math.hypot(e.x, e.y), 1.25);
          assert.ok(Math.abs(s.x * e.y - s.y * e.x) > 1e-5, 'source and sensor must lie on different diameters');
          const d = Math.hypot(e.x - s.x, e.y - s.y);
          near(ring.weights[i][j], (1.25 + 2 / 3 - d) / (4 / 3));
        });
      });
    }
    assert.throws(() => measure(model, active, { ...settings, sensorCount: 3 * k + 1 }), /sensors/);
  }
  assert.throws(() => measure(model, sources, { ...settings, weighting: 'other' }), /distance/);
});

test('adding sensors preserves source realizations and readings at shared angles', () => {
  const settingsFor = n => ({ ...settings, sensorCount: n, noise: 'gaussian', scale: 0.5 });
  const a = measure(model, sources, settingsFor(2));
  for (const n of [4, 6]) {
    const b = measure(model, sources, settingsFor(n));
    assert.deepEqual(b.truth, a.truth);
    assert.deepEqual(b.sourcePositions, a.sourcePositions);
    assert.deepEqual(b.measured[0], a.measured[0]);
    assert.deepEqual(b.measured[n / 2], a.measured[1]);
    assert.equal(pca(b.measured).filter(pc => pc.share > 0).length, n);
  }
});
