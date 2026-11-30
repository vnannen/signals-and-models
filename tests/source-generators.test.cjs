const assert = require('node:assert/strict');
const test = require('node:test');
const model = require('../web/model.js').createModel();
const { randomSource, sourceValue, sourcePoints, sourcePreset } = model;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' differs from ' + expected);
}

test('random parameters replay at the selected complexity, including the limits', () => {
  for (const type of ['polynomial', 'sine', 'step']) {
    for (const count of [type === 'sine' ? 1 : 0, 1, 4, 100]) {
      const first = randomSource(type, count, 0);
      assert.deepEqual(first, randomSource(type, count, 0));
      assert.notDeepEqual(first, randomSource(type, count, 999999));
      const size = first.coefficients ? first.coefficients.length - 1 : (first.components || first.jumps).length;
      assert.equal(size, count);
      assert.ok(sourcePoints(first).every(([x, y]) => x >= -1 && x <= 1 && Number.isFinite(y)));
    }
  }
});

test('balanced polynomial draws vary inside the interval and retain their actual degree', () => {
  for (const degree of [3, 5, 12, 35, 100]) {
    for (const seed of [0, 23, 71, 999999]) {
      const source = randomSource('polynomial', degree, seed);
      assert.equal(source.basis, 'chebyshev');
      assert.notEqual(source.coefficients[degree], 0);
      const weights = source.coefficients.slice(1).map(Math.abs);
      assert.ok(Math.max(...weights) / Math.min(...weights) < 1.55);
      const points = sourcePoints(source);
      const ys = points.map(point => point[1]);
      const range = Math.max(...ys) - Math.min(...ys);
      assert.ok(Math.max(...ys.map(Math.abs)) >= 0.749 && Math.max(...ys.map(Math.abs)) < 1.001);
      for (let quarter = 0; quarter < 4; quarter++) {
        const start = -1 + quarter / 2;
        const local = points.filter(([x]) => x >= start && x <= start + 0.5).map(point => point[1]);
        assert.ok(Math.max(...local) - Math.min(...local) > 0.12 * range);
      }
      const turns = ys.filter((value, i) => (value - ys[i - 1]) * (ys[i + 1] - value) < 0);
      assert.ok(turns.length >= 2);
      for (const x of [-1, -0.75, 0.13, 0.4, 1]) {
        const direct = source.coefficients.reduce((sum, a, k) => sum + a * Math.cos(k * Math.acos(x)), 0);
        close(sourceValue(x, source), direct, 1e-12);
      }
    }
  }
});

test('sine draws use distinct frequency bands and individually visible components', () => {
  for (const count of [1, 2, 8, 100]) {
    const source = randomSource('sine', count, 23);
    const amplitudes = source.components.map(wave => wave.amplitude);
    assert.ok(Math.max(...amplitudes) / Math.min(...amplitudes) < 1.55);
    source.components.forEach(({ frequency, phase }, i) => {
      assert.ok(frequency > 0 && frequency <= 100 && phase >= 0 && phase < 360);
      if (i) assert.ok(frequency - source.components[i - 1].frequency > 0.4);
    });
    const peak = Math.max(...sourcePoints(source).map(([, y]) => Math.abs(y)));
    assert.ok(peak >= 0.749 && peak <= 1.001);
  }
});

test('step draws have separated locations, mixed jump sizes and right-continuous levels', () => {
  assert.deepEqual(sourcePoints({ type: 'step' }), [[-1, -0.65], [0, -0.65], [0, 0.65], [1, 0.65]]);
  const single = seed => Math.abs(randomSource('step', 1, seed).jumps[0].delta);
  assert.notEqual(single(23), single(42));
  for (const count of [0, 1, 2, 9, 100]) {
    const source = randomSource('step', count, 42);
    const graph = sourcePoints(source);
    assert.equal(graph.length, 2 * count + 2);
    let lastX = -1, level = source.initial;
    for (const [i, { location, delta }] of source.jumps.entries()) {
      assert.ok(location - lastX >= 0.39 / count && location < 1);
      assert.equal(sourceValue((location + lastX) / 2, source), level);
      assert.deepEqual(graph[2 * i + 1], [location, level]);
      level += delta;
      assert.equal(sourceValue(location, source), level);
      assert.deepEqual(graph[2 * i + 2], [location, level]);
      lastX = location;
    }
    assert.equal(sourceValue(1, source), level);
    if (count < 2) continue;
    const sizes = source.jumps.map(jump => Math.abs(jump.delta));
    assert.ok(Math.max(...sizes) > 2.4 * Math.min(...sizes));
    assert.ok(graph.every(([, y]) => Math.abs(y) < 1.001));
  }
});

// From the original init() and next() methods compiled with identical uniform
// draws (seed 23) and the two corrected Thom initial-state assignments.
const originalRuns = {
  autoregression: [300, -0.037357762674218975, 0.52265872967109317, 0.65020164352245047, 0.73958439589806546, -2.4908754997727458],
  lorenz: [1000, -0.049656874838692605, -0.046211727447698824, -0.15890886869739784, 5.1852074858328523, 6.9572189010332472],
  pendulum: [1000, -0.01126115364546422, -0.0066178007922509446, -0.0045487840443771323, -3.4648878277635884, -4.7008140342938773],
  thom: [80, 3.0542202133027203, 9.5686347463080175, 8.9304597449720191, 5.9195703525205454, 9.7904383459015047],
};

test('all four historical trajectories follow the compiled C++ updates and interpolate in time', () => {
  for (const [type, [intervals, ...expected]] of Object.entries(originalRuns)) {
    const source = sourcePreset(type);
    const points = sourcePoints(source);
    assert.equal(points.length, intervals + 1);
    assert.equal(points[0][0], -1);
    assert.equal(points.at(-1)[0], 1);
    [0, 1, 2, intervals / 2, intervals].forEach((tick, i) => close(points[tick][1], expected[i], 1e-8));
    close(sourceValue(-1 + 1 / intervals, source), (expected[0] + expected[1]) / 2);
    assert.deepEqual(sourcePoints(JSON.parse(JSON.stringify(source))), points);
    // Inspecting values out of order or modifying a returned plot cannot advance the series.
    sourceValue(0.7, source);
    points[0][1] = 12345;
    close(sourceValue(-1, source), expected[0]);
    source.seed = 24;
    assert.notEqual(sourceValue(-1, source), expected[0]);
  }
});

test('measurement draws and gap scores share one fixed process realization', () => {
  for (const type of Object.keys(originalRuns)) {
    const source = sourcePreset(type);
    const settings = { source, count: 40, seed: 23, noise: 'none', scale: 0 };
    const visible = recipe => model.applyMissingData(model.measure(recipe).observations, 'center');
    const clean = visible(settings);
    const targets = model.gapReference(source, clean.regions);
    for (const [x, y] of [...clean.observations, ...targets]) assert.equal(y, sourceValue(x, source));
    const noisy = visible({ ...settings, noise: 'gaussian', scale: 0.3 });
    assert.deepEqual(noisy.observations.map(p => p[0]), clean.observations.map(p => p[0]));
    assert.notDeepEqual(noisy.observations, clean.observations);
    assert.notDeepEqual(visible({ ...settings, seed: 42 }).observations, clean.observations);
    assert.deepEqual(model.gapReference(source, noisy.regions), targets);
  }
});

test('editing each physical or autoregressive parameter changes the seeded trajectory', () => {
  for (const type of Object.keys(originalRuns)) {
    const source = sourcePreset(type);
    const original = sourcePoints(source);
    for (const key of Object.keys(source).filter(key => !['type', 'intervals', 'seed'].includes(key))) {
      const edited = { ...source, [key]: source[key] + 0.01 };
      assert.notDeepEqual(sourcePoints(edited), original, type + ' ' + key);
    }
    assert.deepEqual(sourcePoints(source), original);
  }
});

test('the fifth lag, the pendulum drive, zero process noise and explosive settings have observable effects', () => {
  const ar = { ...sourcePreset('autoregression'), intervals: 8, scale: 4, processNoise: 0,
    intercept: 1, lag1: 0, lag2: 0, lag5: 1 };
  assert.deepEqual(sourcePoints(ar).map(p => p[1]), [1, 1, 1, 1, 1, 2, 2, 2, 2]);
  const pendulum = { ...sourcePreset('pendulum'), intervals: 3, scale: 20, processNoise: 0, drive: 1 };
  close(sourcePoints(pendulum)[1][1], 0.01);
  for (const type of ['lorenz', 'thom', 'autoregression']) {
    assert.ok(sourcePoints({ ...sourcePreset(type), processNoise: 0 }).every(([, y]) => y === 0));
  }
  assert.throws(() => sourcePoints({ ...ar, lag1: 1e20 }), /grew too large/);
  assert.throws(() => sourcePoints({ ...ar, intervals: 2.5 }), /intervals/);
});
