'use strict';

// Parameters, updates and output scales follow the named series in the 2002 viewer.
const seriesDefinitions = {
  pendulum: {
    name: 'Driven pendulum', intervals: 1000,
    description: 'The curve follows the pendulum angle. Each update advances time by 0.1. A random push changes the angular velocity.',
    parameters: [['damping', 'Damping', 0.2, 0.05], ['drive', 'Drive amplitude', 0.5, 0.1], ['frequency', 'Drive angular frequency', 0.67, 0.01]],
  },
  thom: {
    name: 'Thom map', intervals: 80,
    description: 'Two coordinates are mixed and wrapped into [0, 1) at each update. The graph shows the sine of the first coordinate in turns.',
    parameters: [['a', 'First row · a', 0.5], ['b', 'First row · b', 0.3], ['c', 'Second row · c', 0.3], ['d', 'Second row · d', 0.4]],
  },
  lorenz: {
    name: 'Lorenz attractor', intervals: 1000,
    description: 'The graph follows the first of the three Lorenz coordinates over time. Each Euler update advances time by 0.01.',
    parameters: [['sigma', 'σ (sigma)', 10, 1], ['rho', 'ρ (rho)', 28, 1], ['beta', 'β (beta)', 2.667, 0.01]],
  },
  autoregression: {
    name: 'Autoregressive time series', intervals: 300,
    description: 'Each new value is the intercept plus a weighted sum of the five preceding values and a random shock.',
    parameters: [['intercept', 'Intercept', 0], ['lag1', 'Lag 1 weight', 0.5], ['lag2', 'Lag 2 weight', 0.5],
      ['lag3', 'Lag 3 weight', 0], ['lag4', 'Lag 4 weight', 0], ['lag5', 'Lag 5 weight', 0]],
  },
};

function createSources(randomSequence, makeEvents = createEventSources) {
  const events = makeEvents(randomSequence);
  const isEvent = type => type === 'pulse' || type === 'burst';
  const curveDefaults = {
    sine: { type: 'sine', components: [
      { frequency: 0.5, amplitude: 0.33, phase: 0 },
      { frequency: 1, amplitude: 0.29, phase: 90 },
      { frequency: 1.5, amplitude: 0.26, phase: -45 },
      { frequency: 2, amplitude: 0.23, phase: 60 },
      { frequency: 2.5, amplitude: 0.20, phase: 120 },
    ] },
    polynomial: { type: 'polynomial', basis: 'chebyshev', coefficients: [0.05, 0.18, -0.19, 0.23, 0.21, -0.34] },
    step: { type: 'step', initial: -0.6, jumps: [
      { location: -0.7, delta: 1 }, { location: -0.4, delta: -0.3 }, { location: -0.05, delta: 0.65 },
      { location: 0.3, delta: -1.35 }, { location: 0.7, delta: 0.35 },
    ] },
  };
  // Named recipes from the original browser experiments must replay their recorded measurements.
  const namedSources = {
    sine: { type: 'sine', components: [
      { frequency: 1, amplitude: 0.72, phase: 0 },
      { frequency: 2.5, amplitude: 0.28, phase: 90 },
    ] },
    polynomial: { type: 'polynomial', coefficients: [0.25, 0.4, -0.65, 0.8] },
    step: { type: 'step', initial: -0.65, jumps: [{ location: 0, delta: 1.3 }] },
  };
  for (const [type, spec] of Object.entries(seriesDefinitions)) {
    namedSources[type] = { type, intervals: spec.intervals, seed: 23, processNoise: 0.5, scale: 10, offset: 0,
      ...Object.fromEntries(spec.parameters.map(([key, , value]) => [key, value])) };
  }
  function sourcePreset(type, shape) {
    if (isEvent(type)) return events.preset(type, shape);
    return structuredClone(curveDefaults[type] ?? namedSources[type]);
  }
  function originalSourcePreset(type) {
    return structuredClone(namedSources[type]);
  }

  function nextValue(source) {
    const draw = randomSequence(source.seed);
    const shock = () => source.processNoise * (draw() - 0.5);
    if (source.type === 'autoregression') {
      // The C++ viewer used six initialization draws before its five-lag update.
      const history = Array.from({ length: 6 }, () => 0.1 * shock());
      const weights = [source.lag1, source.lag2, source.lag3, source.lag4, source.lag5];
      return () => {
        let value = source.intercept;
        for (let i = 0; i < weights.length; i++) value += weights[i] * history[i];
        value += shock();
        history.pop();
        history.unshift(value);
        return source.offset + source.scale / 4 * value;
      };
    }
    if (source.type === 'lorenz') {
      let x = 0.01 * shock(), y = 0.01 * shock(), z = 0.01 * shock();
      return () => {
        const nextX = x + 0.01 * source.sigma * (y - x) + shock();
        const nextY = y + 0.01 * (x * (source.rho - z) - y) + shock();
        z = z + 0.01 * (x * y - source.beta * z) + shock();
        x = nextX;
        y = nextY;
        return source.offset + source.scale / 20 * x;
      };
    }
    if (source.type === 'pendulum') {
      let angle = 0.1 * shock(), velocity = 0.1 * shock(), time = 0;
      return () => {
        const nextAngle = angle + 0.1 * velocity;
        velocity = velocity + 0.1 * (Math.sin(angle) - source.damping * velocity
          + source.drive * Math.cos(source.frequency * time)) + shock();
        angle = nextAngle;
        time += 0.1;
        return source.offset + source.scale / 20 * angle;
      };
    }
    // ThomSeries::init seeded a different pair from the one read by next().
    // Start the first update with those intended seeded values.
    let x = 0.1 * shock(), y = 0.1 * shock();
    return () => {
      const u = source.a * x + source.b * y + shock();
      const v = source.c * x + source.d * y + shock();
      x = u - Math.floor(u);
      y = v - Math.floor(v);
      return source.offset + source.scale * Math.sin(u * 6.283185307);
    };
  }

  const trajectories = new WeakMap();
  function trajectory(source) {
    const cached = trajectories.get(source);
    if (cached && cached.keys.every(key => cached.settings[key] === source[key])) return cached.points;
    if (!Number.isInteger(source.intervals) || source.intervals < 1 || source.intervals > 5000) {
      throw new Error('Choose from 1 to 5,000 time intervals.');
    }
    const next = nextValue(source);
    const points = Array.from({ length: source.intervals + 1 }, (_, i) => {
      const y = next();
      if (!Number.isFinite(y) || Math.abs(y) > 1e100) {
        throw new Error('This trajectory grew too large to plot. Try smaller weights, a smaller noise width or fewer time intervals.');
      }
      return [2 * i / source.intervals - 1, y];
    });
    trajectories.set(source, { settings: { ...source }, keys: Object.keys(source), points });
    return points;
  }

  function sourceValue(x, source) {
    if (typeof source === 'string' && isEvent(source)) source = sourcePreset(source);
    if (!source || typeof source === 'string') source = namedSources[source] || namedSources.sine;
    if (isEvent(source.type)) return x >= -1 && x <= 1 ? events.value(source, (x + 1) * events.seconds / 2) : 0;
    if (seriesDefinitions[source.type]) {
      if (x < -1 || x > 1) return 0;
      const points = trajectory(source);
      const position = (x + 1) * source.intervals / 2;
      const index = Math.floor(position);
      const y = points[index][1];
      return index === source.intervals ? y : y + (position - index) * (points[index + 1][1] - y);
    }
    if (source.type === 'step') {
      if (!source.jumps) source = namedSources.step;
      let y = source.initial;
      for (const jump of source.jumps) {
        if (x < jump.location) break;
        y += jump.delta;
      }
      return y;
    }
    if (source.type === 'polynomial') {
      const a = source.coefficients;
      if (source.basis === 'chebyshev') {
        // Clenshaw evaluation avoids expanding into large, cancelling power coefficients.
        let next = 0, after = 0;
        for (let k = a.length - 1; k > 0; k--) {
          const current = a[k] + 2 * x * next - after;
          after = next;
          next = current;
        }
        return a[0] + x * next - after;
      }
      let higher = 0;
      for (let i = a.length - 1; i >= 2; i--) higher = higher * x + a[i];
      return higher * x * x + (a[1] ?? 0) * x + a[0];
    }
    let sum = 0;
    for (const { frequency, amplitude, phase } of source.components) {
      const angle = 2 * Math.PI * frequency * x;
      const degrees = phase % 360;
      // Keep the exact quarter-turn from the original seeded browser example.
      const wave = degrees === 90 || degrees === -270
        ? Math.cos(angle) : Math.sin(angle + degrees * Math.PI / 180);
      sum += amplitude * wave;
    }
    return sum;
  }

  function sourcePoints(source) {
    if (typeof source === 'string') source = isEvent(source) ? sourcePreset(source) : namedSources[source];
    if (isEvent(source.type)) return events.preview(source).points.map(([t, y]) => [2 * t / events.seconds - 1, y]);
    if (seriesDefinitions[source.type]) return trajectory(source).map(point => point.slice());
    if (source.type === 'step') {
      if (!source.jumps) source = namedSources.step;
      let y = source.initial;
      const points = [[-1, y]];
      for (const { location, delta } of source.jumps) {
        points.push([location, y]);
        y += delta;
        points.push([location, y]);
      }
      return [...points, [1, y]];
    }
    const chebyshev = source.basis === 'chebyshev';
    const frequency = source.type === 'sine' ? Math.max(...source.components.map(w => w.frequency)) : 0;
    // Resolve the fastest wave, and cluster Chebyshev samples at the ends.
    const intervals = Math.max(400, 2 * Math.ceil(24 * frequency), chebyshev ? 16 * (source.coefficients.length - 1) : 0);
    return Array.from({ length: intervals + 1 }, (_, i) => {
      const x = chebyshev && 2 * i !== intervals ? -Math.cos(Math.PI * i / intervals) : 2 * i / intervals - 1;
      return [x, sourceValue(x, source)];
    });
  }

  const rounded = value => Number(value.toFixed(5));
  function drawSteps(count, draw) {
    const large = Array.from({ length: count }, (_, i) => i % 2 === 0);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      [large[i], large[j]] = [large[j], large[i]];
    }
    let level = 0, low = 0, high = 0;
    const jumps = large.map((isLarge, i) => {
      const location = rounded(-1 + 2 * (i + 0.2 + 0.6 * draw()) / count);
      const size = isLarge ? 0.7 + 0.3 * draw() : 0.12 + 0.16 * draw();
      let sign = draw() < 0.5 ? -1 : 1;
      if (Math.abs(level + sign * size) > 1) sign = -sign;
      level += sign * size;
      low = Math.min(low, level);
      high = Math.max(high, level);
      return { location, delta: sign * size };
    });
    if (!count) return { type: 'step', initial: rounded(1.8 * draw() - 0.9), jumps };
    const scale = 2 * (0.75 + 0.25 * draw()) / (high - low);
    return { type: 'step', initial: rounded(-scale * (low + high) / 2),
      jumps: jumps.map(({ location, delta }) => ({ location, delta: rounded(scale * delta) })) };
  }

  function polynomialVariation(source) {
    // Reward a visible change in each part of the interval, including the middle.
    const samples = Math.max(20, 2 * source.coefficients.length);
    const ranges = [];
    for (let part = 0; part < 4; part++) {
      let low = Infinity, high = -Infinity;
      for (let i = 0; i <= samples; i++) {
        const y = sourceValue(-1 + (part + i / samples) / 2, source);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
      ranges.push(high - low);
    }
    return Math.min(...ranges) / Math.max(...ranges);
  }

  function randomSource(type, count, seed) {
    const minimum = type === 'sine' ? 1 : 0;
    if (!['sine', 'polynomial', 'step'].includes(type) || !Number.isInteger(count) || count < minimum || count > 100) {
      throw new Error('Choose a supported source family and complexity.');
    }
    const draw = randomSequence(seed);
    if (type === 'step') return drawSteps(count, draw);
    const weight = () => 0.65 + 0.35 * draw();
    let source;
    if (type === 'sine') {
      const components = Array.from({ length: count }, (_, i) => ({
        frequency: rounded(0.85 * (i + 0.75 + 0.5 * draw())), amplitude: weight(), phase: Math.floor(360 * draw()),
      }));
      source = { type, components };
    } else {
      let best = -1;
      for (let i = 0; i < 12; i++) {
        const coefficients = Array.from({ length: count + 1 }, (_, k) => {
          const magnitude = k === 0 && count > 0 ? 0.15 * draw() : weight();
          return draw() < 0.5 ? -magnitude : magnitude;
        });
        const candidate = { type, basis: 'chebyshev', coefficients };
        const balance = count < 3 ? 1 : polynomialVariation(candidate);
        if (balance > best) { source = candidate; best = balance; }
        if (balance >= 0.55) break;
      }
    }
    const peak = Math.max(...sourcePoints(source).map(([, y]) => Math.abs(y)));
    const scale = (0.75 + 0.25 * draw()) / peak;
    if (type === 'sine') {
      for (const wave of source.components) wave.amplitude = rounded(wave.amplitude * scale);
    } else {
      source.coefficients = source.coefficients.map(value => rounded(value * scale));
    }
    return source;
  }

  return { sourcePreset, originalSourcePreset, sourceValue, sourcePoints, randomSource,
    recordingSeconds: events.seconds, eventPreview: events.preview };
}

if (typeof module !== 'undefined') {
  const { createEventSources } = require('./event-sources.js');
  module.exports = { createSources: random => createSources(random, createEventSources) };
}
