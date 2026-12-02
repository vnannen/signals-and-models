const assert = require('node:assert/strict');
const test = require('node:test');
const model = require('../web/model.js').createModel();
const { measure, pca } = require('../web/separation-model.js');

const at = (source, t) => model.sourceValue(2 * t / model.recordingSeconds - 1, source);
const near = (a, b, delta = 1e-8) => assert.ok(Math.abs(a - b) < delta, a + ' differs from ' + b);

test('one and three events are views of the same seeded recording, including the quiet intervals', () => {
  for (const [type, shape] of [['pulse', 'heartbeat'], ['pulse', 'blink'], ['burst', 'muscle'], ['burst', 'vibration']]) {
    const source = model.sourcePreset(type, shape);
    const one = model.eventPreview(source, 'one'), three = model.eventPreview(source, 'three');
    assert.equal(one.intervals.length, 1);
    assert.equal(three.intervals.length, 3);
    assert.deepEqual(one.intervals[0], three.intervals[0]);
    assert.deepEqual(one.points.slice(0, -1), three.points.slice(0, one.points.length - 1));
    assert.deepEqual(three, model.eventPreview(structuredClone(source), 'three'));
    assert.notDeepEqual(three.intervals, model.eventPreview({ ...source, seed: 24 }, 'three').intervals);
    assert.equal(one.points[0][1], 0);
    assert.equal(one.points.at(-1)[1], 0);
    for (let i = 0; i < 2; i++) {
      const t = (three.intervals[i].end + three.intervals[i + 1].start) / 2;
      if (t <= 10) assert.equal(at(source, t), 0);
    }
    const graph = model.sourcePoints(source);
    assert.equal(graph[0][0], -1);
    assert.equal(graph.at(-1)[0], 1);
    for (let i = 0; i < graph.length; i += 29) near(model.sourceValue(graph[i][0], source), graph[i][1]);
    assert.ok(model.sourcePoints({ ...source, amplitude: 0 }).every(([, y]) => y === 0));
  }
});

test('counting up to thirty complete events preserves their timing and the ten-second measurements', () => {
  for (const [type, shape] of [['pulse', 'heartbeat'], ['pulse', 'blink'], ['burst', 'muscle'], ['burst', 'vibration']]) {
    const source = { ...model.sourcePreset(type, shape), rate: 12 };
    const settings = { sensorCount: 2, count: 100, weighting: 'linear', noise: 'gaussian', scale: 0.5, seed: 23 };
    const measured = measure(model, [source], settings);
    const longest = model.eventPreview(source, 30);
    assert.ok(longest.end > model.recordingSeconds);
    for (let count = 1; count <= 30; count++) {
      const view = model.eventPreview(source, count);
      assert.equal(view.intervals.length, count);
      assert.deepEqual(view.intervals, longest.intervals.slice(0, count));
      assert.ok(view.end > view.intervals.at(-1).end);
      if (count < 30) assert.ok(view.end < longest.intervals[count].start);
      assert.deepEqual(view.points.at(-1), [view.end, 0]);
    }
    assert.equal(model.eventPreview(source, 'recording').end, model.recordingSeconds);
    assert.deepEqual(measure(model, [source], settings), measured);
    for (const invalid of [0, 31, 1.5, NaN]) assert.throws(() => model.eventPreview(source, invalid), /whole number/);
  }
});

test('the heartbeat has signed QRS deflections and a blink has an asymmetric peak and optional pairs', () => {
  const pulse = { ...model.sourcePreset('pulse'), variation: 0 };
  const { start, end } = model.eventPreview(pulse, 'one').intervals[0];
  const duration = end - start, width = pulse.qrsMs / 1000 / duration;
  const phase = u => at(pulse, start + duration * u);
  assert.ok(phase(0.16) > 0 && phase(0.73) > phase(0.16) && phase(0.43) > 3 * phase(0.73));
  assert.ok(phase(0.43 - 0.30 * width) < 0 && phase(0.43 + 0.32 * width) < 0);
  assert.notEqual(at({ ...pulse, qrsMs: 120 }, start + duration * 0.46), phase(0.46));
  const blink = { ...model.sourcePreset('pulse', 'blink'), variation: 0, pairPercent: 0 };
  const normal = model.eventPreview(blink, 'three').intervals;
  const paired = model.eventPreview({ ...blink, pairPercent: 100 }, 'three').intervals;
  assert.ok(paired[1].start < normal[1].start);
  near(paired[2].start, normal[2].start);
  const t = u => normal[0].start + u * (normal[0].end - normal[0].start);
  near(at(blink, t(0.28)), blink.amplitude);
  assert.ok(at(blink, t(0.15)) > at(blink, t(0.85)));
});

test('diaphragm and vibration share the active envelope and keep its timing separate from the carrier', () => {
  const muscle = model.sourcePreset('burst');
  const vibration = model.sourcePreset('burst', 'vibration');
  const sequence = model.eventPreview(muscle, 'three');
  const regular = model.eventPreview(vibration, 'three');
  assert.deepEqual(sequence.intervals, regular.intervals);
  assert.notDeepEqual(sequence.points, regular.points);
  sequence.intervals.forEach(({ start, end }, i) => {
    assert.ok(end - start >= 1.44 && end - start <= 1.76);
    if (i) {
      const gap = start - sequence.intervals[i - 1].end;
      assert.ok(gap >= 2.16 && gap <= 2.64);
    }
  });
  const slower = { ...muscle, rate: 12, activePercent: 20, variation: 0 };
  const events = model.eventPreview(slower, 'three').intervals;
  near(events[0].end - events[0].start, 1);
  near(events[1].start - events[0].end, 4);
  const fasterCarrier = model.eventPreview({ ...muscle, carrierHz: 50 }, 'three');
  assert.deepEqual(fasterCarrier.intervals, sequence.intervals);
  assert.notDeepEqual(fasterCarrier.points, sequence.points);
  assert.throws(() => model.eventPreview({ ...muscle, rate: 0 }), /Events per minute/);
});

test('both workflows measure the accepted event waveform, independent of the measurement seed', () => {
  const sources = ['pulse', 'burst'].map(type => model.sourcePreset(type));
  const settings = { sensorCount: 6, count: 2001, weighting: 'linear', noise: 'gaussian', scale: 0.5, seed: 23 };
  const ring = measure(model, sources, settings);
  const again = measure(model, sources, { ...settings, seed: 24 });
  assert.deepEqual(ring.truth, again.truth);
  assert.notDeepEqual(ring.measured[0], again.measured[0]);
  const clean = measure(model, sources, { ...settings, noise: 'none' });
  assert.equal(pca(clean.measured).filter(pc => pc.share > 0).length, 2);
  sources.forEach((source, j) => {
    for (const i of [25, 82, 317, 1540, 1990]) near(ring.truth[j][i], at(source, ring.time[i]));
    const curve = model.measure({ source, count: 100, noise: 'none', scale: 0, seed: 23 });
    for (const [x, y] of curve.observations) near(y, model.sourceValue(x, source));
  });
});
