'use strict';

const model = createModel();
const byId = id => document.getElementById(id);
const experiment = byId('experiment');
const fitting = byId('fitting');
const sourceStage = byId('source-stage');
const experimentStage = byId('experiment-stage');
const families = {
  polynomial: { name: 'Polynomial', label: 'Degree', max: 100, initial: 12, first: 0, baseline: 0 },
  spline: { name: 'Natural cubic spline', label: 'Interior knots', initial: 4, first: 0, baseline: -1 },
  trigonometric: { name: 'Trigonometric', label: 'Harmonics', max: 16, initial: 5, first: 0, baseline: 0 },
  tree: { name: 'Regression tree', label: 'Maximum leaves', max: 20, initial: 6, first: 1, baseline: 1 },
};
let family = 'polynomial';
const previousFits = new Map();
let fittedPeriod;
const scoreTable = byId('scores');
const trainColor = '#1162b6';
const testColor = '#a3490c';
const fitColor = '#6040ae';
let generated;
let generatedSettings;
let pendingSettings = false;
let acceptedSource;
let sourceCurve = [];
let results = [];
let selectedLevel;
let worker;
let revealed = false;
let errorX;
let runStatus = '';
let distinctTrainingX = 0;
let pendingRender = 0;
let splitProblem = '';

function readSettings() {
  const data = new FormData(experiment);
  return {
    source: acceptedSource, coverage: data.get('coverage'), noise: data.get('noise'),
    count: Number(data.get('count')), seed: Number(data.get('seed')),
    scale: Number(data.get('scale')), fraction: Number(data.get('fraction')), split: data.get('split'),
  };
}

function setMessage(message, isError = false) {
  byId('message').textContent = message;
  byId('message').classList.toggle('error', isError);
}

function updateStatus() {
  if (!generated) {
    setMessage('Choose the sampling and noise settings, then generate data from this source.');
    return;
  }
  const count = `${generated.training.length} training · ${generated.test.length} test`;
  const fit = results.find(result => result.level === selectedLevel);
  const training = fit ? ` · Training MSE ${format(fit.trainingMse)}` : '';
  const test = fit && revealed ? ` · Test MSE ${format(fit.testMse)}` : '';
  setMessage(count + training + test + runStatus);
}

function updateSplineLimit() {
  if (family !== 'spline') return;
  const input = fitting.elements.degree;
  const maxKnots = Math.max(0, distinctTrainingX - 2);
  input.max = maxKnots;
  if (input.valueAsNumber > maxKnots) input.value = maxKnots;
  byId('spline-limit').textContent = distinctTrainingX < 2
    ? 'A spline needs at least two distinct training x values.'
    : `Maximum ${maxKnots} interior knots for ${distinctTrainingX} distinct training x values.`;
}

function updateFitControls() {
  byId('stop').hidden = !worker;
  for (const button of fitting.querySelectorAll('button[type=submit]')) {
    button.disabled = Boolean(!generated || worker || pendingSettings || splitProblem || (family === 'spline' && distinctTrainingX < 2));
  }
}

function stopFit() {
  cancelAnimationFrame(pendingRender);
  pendingRender = 0;
  if (worker) worker.terminate();
  worker = null;
  updateFitControls();
}

function describeSplitProblem(sample, settings) {
  if (!sample.test.length) {
    if (settings.coverage === 'gap' && settings.split === 'middle') {
      return 'The shaded test band sits inside the sampling gap, so it has no observations. '
        + 'Switch to Uniform sampling or hold out the right edge, then generate data again.';
    }
    if (sample.band) {
      return 'No observations landed in the shaded test band. Increase Observations or use a random split, then generate data again.';
    }
    return 'The test percentage gave zero test observations for this sample size. Increase the percentage or Observations, then generate data again.';
  }
  if (!sample.training.length) {
    return 'All observations were assigned to the test set. Change the split to leave some for training, then generate data again.';
  }
  return '';
}

function generationError(message) {
  const output = byId('generation-error');
  output.textContent = message;
  output.hidden = !message;
}

function updatePendingSettings() {
  const settings = readSettings();
  pendingSettings = Boolean(generatedSettings && (experiment.matches(':invalid')
    || Object.keys(settings).some(key => settings[key] !== generatedSettings[key])));
  byId('pending-settings').hidden = !pendingSettings;
  updateFitControls();
}

function clearFits() {
  stopFit();
  previousFits.clear();
  results = [];
  selectedLevel = undefined;
  revealed = false;
}

function showExperiment() {
  sourceStage.hidden = true;
  experimentStage.hidden = false;
  byId('accepted-name').textContent = sourceName(acceptedSource);
  renderResults();
  byId('accepted-heading').focus();
}

function acceptSource(source) {
  if (JSON.stringify(source) !== JSON.stringify(acceptedSource)) {
    acceptedSource = source;
    sourceCurve = model.sourcePoints(source);
    generated = generatedSettings = undefined;
    distinctTrainingX = 0;
    splitProblem = runStatus = '';
    clearFits();
    generationError('');
  }
  updatePendingSettings();
  showExperiment();
}

const sourceEditor = createSourceEditor(model, acceptSource);
function editSource() {
  experimentStage.hidden = true;
  sourceStage.hidden = false;
  byId('cancel-source').hidden = !acceptedSource;
  byId('open-example').hidden = Boolean(acceptedSource);
  sourceEditor.open(acceptedSource || model.sourcePreset('sine'), Boolean(generated));
}

function generate() {
  if (!acceptedSource) return false;
  generationError('');
  const settings = readSettings();
  let next;
  try {
    next = model.generate(settings);
  } catch (error) {
    generationError(error.message);
    return false;
  }
  generated = next;
  generatedSettings = settings;
  const { coverage, noise, split } = experiment.elements;
  const noiseLabel = settings.noise === 'none' ? 'no y noise'
    : `${noise.selectedOptions[0].text} y noise (${byId('scale-label').textContent} ${settings.scale})`;
  const splitLabel = settings.split === 'random' ? `random ${settings.fraction}% test split` : split.selectedOptions[0].text;
  byId('pending-settings').textContent = `Settings changed. The displayed data use ${settings.count} observations, seed ${settings.seed}, `
    + `${coverage.selectedOptions[0].text.toLowerCase()} sampling, ${noiseLabel} and ${splitLabel}. Choose Generate data to apply your edits.`;
  distinctTrainingX = new Set(next.training.map(([x]) => x)).size;
  updateSplineLimit();
  splitProblem = describeSplitProblem(next, settings);
  clearFits();
  updatePendingSettings();
  runStatus = splitProblem ? '' : ' · New data ready';
  renderResults();
  return true;
}

function fit(level, sweep) {
  if (!generated || pendingSettings || splitProblem || (family === 'spline' && distinctTrainingX < 2)) return;
  stopFit();
  const spec = families[family];
  const levels = sweep ? Array.from({ length: level - spec.first + 1 }, (_, i) => i + spec.first) : [level];
  if (!levels.includes(spec.baseline)) levels.unshift(spec.baseline);
  const period = fitting.elements.period.valueAsNumber;
  if (family === 'polynomial' && distinctTrainingX <= level) {
    setMessage(`Degree ${level} needs at least ${level + 1} distinct training observations.`, true);
    return;
  }
  fittedPeriod = family === 'trigonometric' ? period : undefined;
  previousFits.delete(comparisonKey());
  results = [];
  selectedLevel = undefined;
  runStatus = ` · Fitting 0 / ${levels.length}`;
  renderResults();
  byId('no-fits').hidden = true;

  const workerSource = `
    const model = (${createModel.toString()})();
    const curves = (${createCurveModels.toString()})();
    onmessage = event => {
      try {
        const input = event.data;
        if (input.family === 'polynomial') {
          model.fitModels({ ...input, degrees: input.levels }, ({ degree, ...result }) => {
            postMessage({ result: { ...result, level: degree, parameters: degree + 1 } });
          });
        } else {
          curves.fitCurveModels(input, result => postMessage({ result }));
        }
        postMessage({ done: true });
      } catch (error) {
        postMessage({ error: error.message });
      }
    };
  `;
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  try {
    worker = new Worker(url);
  } catch (error) {
    showFitError(error.message);
    return;
  } finally {
    URL.revokeObjectURL(url);
  }
  const currentWorker = worker;
  currentWorker.onmessage = ({ data }) => {
    if (worker !== currentWorker) return;
    if (data.error) {
      showFitError(data.error);
    } else if (data.result) {
      results.push(data.result);
      selectedLevel = data.result.level;
      runStatus = ` · Fitting ${results.length} / ${levels.length}`;
      if (!pendingRender) {
        pendingRender = requestAnimationFrame(() => {
          pendingRender = 0;
          renderResults();
        });
      }
    } else if (data.done) {
      stopFit();
      runStatus = '';
      renderResults();
    }
  };
  currentWorker.onerror = event => {
    if (worker !== currentWorker) return;
    showFitError(event.message || 'The browser could not start the calculation worker.');
  };
  currentWorker.postMessage({ training: generated.training, test: generated.test, levels, family, period });
  updateFitControls();
}

function showFitError(message) {
  stopFit();
  runStatus = '';
  renderResults();
  setMessage(message, true);
}

function drawData() {
  if (experimentStage.hidden || !acceptedSource) return;
  const training = generated?.training || [];
  const sample = revealed ? [...training, ...generated.test] : training;
  const graph = sourcePlot(byId('data-plot'), sourceCurve, sample);
  const { context, x, area } = graph;
  if (generated?.band) {
    context.fillStyle = '#ffead6';
    context.fillRect(x(generated.band[0]), area.top, x(generated.band[1]) - x(generated.band[0]), area.bottom - area.top);
  }
  path(graph, sourceCurve, '#657690', true);
  const fit = results.find(result => result.level === selectedLevel);
  if (fit) path(graph, fit.curve, fitColor);
  dots(graph, training, trainColor);
  if (revealed) dots(graph, generated.test, testColor, true);
}

function complexity(fit) {
  return family === 'tree' ? fit.level : fit.parameters;
}

function drawErrors() {
  if (!generated || experimentStage.hidden) return;
  const log = byId('log-scale').checked;
  const training = results.map(fit => [complexity(fit), fit.trainingMse]);
  const test = revealed ? results.map(fit => [complexity(fit), fit.testMse]) : [];
  const values = [...training, ...test].map(point => point[1]).filter(Number.isFinite);
  const maxCount = Math.max(2, ...training.map(point => point[0]));
  const xStep = Math.ceil((maxCount - 1) / 5);
  const xTicks = [];
  for (let count = 1; count < maxCount; count += xStep) xTicks.push(count);
  xTicks.push(maxCount);

  const positive = values.filter(value => value > 0);
  const high = positive.length ? Math.ceil(Math.log10(Math.max(...positive))) : 0;
  const low = Math.min(high - 2, positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -2);
  const transform = value => Math.max(low, Math.log10(value));
  const exponentStep = Math.ceil((high - low) / 5);
  const logTicks = Array.from({ length: Math.floor((high - low) / exponentStep) + 1 }, (_, i) => low + i * exponentStep);
  const yTicks = log ? logTicks : linearTicks(0, Math.max(0, ...values) || 1);
  const logLabel = exponent => exponent < -3 || exponent >= 4 ? `1e${exponent}` : format(10 ** exponent);
  const graph = plot(byId('error-plot'), [1, maxCount], [yTicks[0], log ? high : yTicks.at(-1)],
    family === 'tree' ? 'Maximum leaves' : 'Fitted parameters', log ? 'MSE (log)' : 'MSE', xTicks, yTicks,
    log ? logLabel : format);
  const formatSeries = points => points.filter(([, value]) => Number.isFinite(value))
    .map(([count, value]) => [count, log ? transform(value) : value]);
  const selected = results.find(fit => fit.level === selectedLevel);
  if (selected) {
    const selectedX = graph.x(complexity(selected));
    graph.context.strokeStyle = '#ccd7ea';
    graph.context.beginPath();
    graph.context.moveTo(selectedX, graph.area.top);
    graph.context.lineTo(selectedX, graph.area.bottom);
    graph.context.stroke();
  }
  path(graph, formatSeries(training), trainColor);
  dots(graph, formatSeries(training), trainColor);
  path(graph, formatSeries(test), testColor, true);
  dots(graph, formatSeries(test), testColor, true);
  errorX = graph.x;
}

function fitLabel(level) {
  if (level < 0) return 'Training mean';
  if (family === 'spline' && level === 0) return 'Line';
  return `${families[family].label.toLowerCase()} ${level}`;
}

function comparisonKey() {
  return fittedPeriod === undefined ? family : `${family}-${fittedPeriod}`;
}

function renderComparison() {
  const rows = byId('comparison-scores');
  rows.replaceChildren();
  for (const fit of previousFits.values()) {
    const row = rows.insertRow();
    row.insertCell().textContent = fit.name;
    row.insertCell().textContent = format(fit.trainingMse);
    row.insertCell().textContent = revealed ? format(fit.testMse) : 'Hidden';
  }
  byId('comparison').hidden = rows.rows.length < 2;
}

function selectLevel(level) {
  selectedLevel = level;
  const selected = results.find(fit => fit.level === level);
  if (selected) {
    const period = fittedPeriod === undefined ? '' : `, period ${format(fittedPeriod)}`;
    const name = `${families[family].name}, ${fitLabel(level)}${period}`;
    previousFits.set(comparisonKey(), { name, trainingMse: selected.trainingMse, testMse: selected.testMse });
  }
  byId('fit-degree').textContent = selected ? `(${fitLabel(level)})` : '';
  renderComparison();
  document.querySelector('.fit-key').hidden = selectedLevel === undefined;
  for (const button of scoreTable.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.level) === level));
  }
  drawData();
  drawErrors();
  updateStatus();
}

function renderResults() {
  fitting.hidden = byId('error-panel').hidden = !generated;
  byId('train-key').hidden = byId('reveal').hidden = !generated;
  byId('data-title').textContent = generated ? 'Observations and fit' : 'Source curve';
  const splitNotice = byId('split-problem');
  splitNotice.textContent = splitProblem;
  splitNotice.hidden = !splitProblem;
  byId('band-key').hidden = !generated?.band;
  byId('reveal').disabled = !generated?.test.length;
  byId('no-fits').hidden = Boolean(splitProblem || results.length || worker);
  byId('reveal').setAttribute('aria-pressed', String(revealed));
  byId('reveal').textContent = revealed ? 'Hide test results' : 'Reveal test results';
  byId('test-key').hidden = !revealed;
  byId('test-line').hidden = !revealed;
  scoreTable.replaceChildren();
  byId('complexity-column').textContent = families[family].label;
  byId('parameters-column').textContent = family === 'tree' ? 'Leaves fitted' : 'Parameters';
  for (const { level, parameters, trainingMse, testMse } of results) {
    const row = scoreTable.insertRow();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = level;
    button.textContent = level < 0 ? 'Mean' : level;
    button.setAttribute('aria-label', `Show ${fitLabel(level)} fit`);
    row.insertCell().append(button);
    row.insertCell().textContent = parameters;
    row.insertCell().textContent = format(trainingMse);
    row.insertCell().textContent = revealed ? format(testMse) : 'Hidden';
  }
  selectLevel(selectedLevel);
}

experiment.addEventListener('submit', event => {
  event.preventDefault();
  generate();
});
experiment.addEventListener('invalid', event => {
  const field = event.target.labels?.[0]?.textContent.trim() || 'Experiment setting';
  generationError(`Check “${field}”. ${event.target.validationMessage}`);
}, true);
experiment.addEventListener('input', () => {
  generationError('');
  updatePendingSettings();
});
experiment.addEventListener('change', updatePendingSettings);
experiment.elements.noise.addEventListener('change', event => {
  const kind = event.target.value;
  const labels = { gaussian: 'Std. dev.', uniform: 'Half-width', exponential: 'Scale', cauchy: 'Scale', none: 'Scale' };
  byId('scale-label').textContent = labels[kind];
  experiment.elements.scale.disabled = kind === 'none';
});
experiment.elements.split.addEventListener('change', event => {
  byId('fraction-field').hidden = event.target.value !== 'random';
  experiment.elements.fraction.disabled = event.target.value !== 'random';
});
fitting.elements.family.addEventListener('change', () => {
  stopFit();
  family = fitting.elements.family.value;
  const spec = families[family];
  const input = fitting.elements.degree;
  input.min = spec.first;
  input.max = spec.max ?? '';
  input.value = spec.initial;
  byId('complexity-label').textContent = spec.label;
  byId('period-field').hidden = family !== 'trigonometric';
  fitting.elements.period.disabled = family !== 'trigonometric';
  byId('fit-single').textContent = family === 'polynomial' ? 'Fit degree' : 'Fit model';
  byId('fit-sweep').textContent = family === 'polynomial' ? 'Fit 0 to degree' : 'Sweep fits';
  byId('spline-note').hidden = family !== 'spline';
  byId('spline-limit').hidden = family !== 'spline';
  if (family === 'spline') input.setAttribute('aria-describedby', 'spline-limit');
  else input.removeAttribute('aria-describedby');
  updateSplineLimit();
  updateFitControls();
  results = [];
  selectedLevel = undefined;
  runStatus = '';
  renderResults();
});
fitting.addEventListener('submit', event => {
  event.preventDefault();
  fit(fitting.elements.degree.valueAsNumber, event.submitter?.value === 'sweep');
});
byId('stop').addEventListener('click', () => {
  stopFit();
  runStatus = ' · Fit cancelled';
  renderResults();
});
byId('reveal').addEventListener('click', () => {
  revealed = !revealed;
  renderResults();
});
byId('log-scale').addEventListener('change', drawErrors);
scoreTable.addEventListener('click', event => {
  if (event.target.matches('button[data-level]')) selectLevel(Number(event.target.dataset.level));
});
byId('error-plot').addEventListener('click', event => {
  if (!results.length) return;
  const closest = results.reduce((a, b) =>
    Math.abs(errorX(complexity(a)) - event.offsetX) <= Math.abs(errorX(complexity(b)) - event.offsetX) ? a : b);
  selectLevel(closest.level);
});
new ResizeObserver(() => {
  drawData();
  drawErrors();
}).observe(document.querySelector('.results'));

byId('edit-source').addEventListener('click', () => {
  editSource();
  byId('source-heading').focus();
});
byId('cancel-source').addEventListener('click', showExperiment);
byId('open-example').addEventListener('click', () => {
  acceptSource(model.sourcePreset('sine'));
  if (generate()) fit(fitting.elements.degree.valueAsNumber, true);
});
editSource();
