'use strict';

// Version 2 saves independently generated splits. Version 1 replays its split from the measurement seed.
function interpolationWidths(maximum) {
  return Array.from({length: 11}, (_, i) => Number((maximum * (i / 10)).toPrecision(15)));
}

function parseExperimentSettings(text, engine) {
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('Choose a valid JSON settings file.'); }
  if (data?.format !== 'signals-and-models' || ![1, 2].includes(data.version)) {
    throw new Error('This viewer opens Signals & Models settings versions 1 and 2.');
  }

  function invalid(key) { throw new Error('Invalid settings for ' + key + '.'); }
  function number(value, key, min = -Infinity, max = Infinity, integer = false) {
    if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) invalid(key);
    return value;
  }
  function choice(value, options, key) {
    if (!options.includes(value)) invalid(key);
    return value;
  }
  function rows(value, key, min, max) {
    if (!Array.isArray(value) || value.length < min || value.length > max) invalid(key);
    return value;
  }
  const seed = value => number(value, 'seed', 0, 999999, true);
  const amplitude = value => number(value, 'source value', -1e100, 1e100);
  const exercise = choice(data.exercise, ['curve-fitting', 'missing-data'], 'exercise');
  const input = data.source;
  const type = choice(input?.type, ['sine', 'polynomial', 'step', 'pulse', 'burst', 'pendulum', 'thom', 'lorenz', 'autoregression'], 'source family');
  const source = {type};
  if (type === 'polynomial') {
    const basis = choice(input.basis ?? 'powers', ['powers', 'chebyshev'], 'polynomial basis');
    if (basis === 'chebyshev') source.basis = basis;
    source.coefficients = rows(input.coefficients, 'polynomial coefficients', 1, 101).map(amplitude);
  } else if (type === 'sine') {
    source.components = rows(input.components, 'sine components', 1, 100).map(wave => ({
      frequency: number(wave?.frequency, 'frequency', 0, 100), amplitude: amplitude(wave?.amplitude),
      phase: number(wave?.phase, 'phase')
    }));
  } else if (type === 'step') {
    source.initial = amplitude(input.initial);
    source.jumps = rows(input.jumps, 'jumps', 0, 100).map(jump => ({
      location: number(jump?.location, 'jump location', -1, 1), delta: amplitude(jump?.delta)
    }));
    if (source.jumps.some(({location}, i, all) => location <= (all[i-1]?.location ?? -1) || location >= 1)) invalid('jump locations');
  } else {
    if (type === 'pulse' || type === 'burst') source.shape = choice(input.shape,
      type === 'pulse' ? ['heartbeat', 'blink'] : ['muscle', 'vibration'], 'event shape');
    const preset = engine.sourcePreset(type, source.shape);
    for (const key of Object.keys(preset)) {
      if (key === 'type' || key === 'shape') continue;
      if (key === 'seed') source[key] = seed(input[key]);
      else if (key === 'intervals') source[key] = number(input[key], key, 1, 5000, true);
      else if (key === 'processNoise') source[key] = number(input[key], key, 0, 1e100);
      else source[key] = amplitude(input[key]);
    }
  }
  // Also checks event-specific limits and the stability of dynamical sources before touching the page.
  if (!engine.sourcePoints(source).every(([, y]) => Number.isFinite(y))) invalid('source waveform');
  const parameterSeed = data.sourceParameterSeed == null ? null : seed(data.sourceParameterSeed);

  let measurement = null;
  if (data.measurement !== null) {
    const m = data.measurement;
    measurement = { count: number(m?.count, 'observation count', 4, 5000, true),
      noise: choice(m?.noise, ['none', 'gaussian', 'uniform', 'exponential', 'cauchy'], 'noise'),
      scale: number(m?.scale, 'noise scale', 0, 10), seed: seed(m?.seed) };
    if (m.fixedSeed !== undefined) measurement.fixedSeed = choice(m.fixedSeed, [true, false], 'fixed measurement seed');
  }
  const mask = exercise === 'missing-data' ? {
    pattern: choice(data.missingData?.pattern, ['none', 'center', 'edges', 'three', 'ten'], 'missing pattern'),
    percent: number(data.missingData?.percent, 'missing percentage', 0, 100)
  } : {pattern: 'none', percent: 10};
  const method = choice(data.split?.method, ['random', 'region', 'three', 'ten'], 'training–test split');
  const split = {method};
  if (method === 'region') {
    split.from = number(data.split.from, 'start of test region', -1, 1);
    split.to = number(data.split.to, 'end of test region', -1, 1);
    if (split.from >= split.to) invalid('test region endpoints');
  } else split.testPercent = number(data.split.testPercent, 'test percentage', 1, 99);

  if (method === 'random') {
    if (data.split.seed !== undefined) split.seed = seed(data.split.seed);
    if (data.split.fixedSeed !== undefined) split.fixedSeed = choice(data.split.fixedSeed, [true, false], 'fixed split seed');
    if (split.fixedSeed && split.seed === undefined) invalid('fixed split seed');
  }

  const m = data.model;
  const family = choice(m?.family, ['polynomial', 'spline', 'trigonometric', 'tree', 'interpolation'], 'model family');
  const model = {family, ignoreOutliers: choice(m.ignoreOutliers, [true, false], 'outlier exclusion'),
    outlierPercent: number(m.outlierPercent, 'outlier percentage', 0, 100)};
  if (family === 'interpolation') {
    model.smoothing = choice(m.smoothing, ['none', 'box', 'gaussian'], 'interpolation smoothing');
    if (model.smoothing !== 'none') {
      model.order = choice(m.order, ['before', 'after'], 'smoothing order');
      model.maximumWidth = number(m.maximumWidth, 'maximum smoothing width', Number.MIN_VALUE);
    }
  } else {
    const limit = { polynomial: 100, spline: 4998, tree: 20, trigonometric: 20 }[family];
    model.maximum = number(m.maximum, 'maximum model complexity', family === 'tree' ? 1 : 0, limit, true);
    if (family === 'trigonometric') model.period = number(m.period, 'period', 0.05, 20);
  }
  const v = data.view ?? {};
  const view = {trimPercent: choice(v.trimPercent ?? 0, [0, 10, 20, 50], 'y-axis trim')};
  for (const key of ['logMse', 'smoothErrors', 'compressOutliers', 'includeFullFit', 'revealTest', 'revealSource']) {
    view[key] = choice(v[key] ?? (key === 'logMse'), [true, false], key);
  }
  view.selectedLevel = v.selectedLevel == null ? null : number(v.selectedLevel, 'selected model', -1);
  if (view.selectedLevel !== null) {
    if (!measurement) invalid('selected model without measurements');
    if (family === 'interpolation') {
      const widths = model.smoothing === 'none' ? [0] : interpolationWidths(model.maximumWidth);
      if (!widths.includes(view.selectedLevel)) invalid('selected smoothing width');
    } else {
      const first = family === 'spline' ? -1 : family === 'tree' ? 1 : 0;
      number(view.selectedLevel, 'selected model', first, model.maximum, true);
    }
  }
  return {format: data.format, version: data.version, exercise, source, sourceParameterSeed: parameterSeed,
    measurement, missingData: mask, split, model, view};
}

if (typeof module !== 'undefined') module.exports = { parseExperimentSettings };
