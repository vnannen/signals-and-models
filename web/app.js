'use strict';

const model = createModel();
const byId = id => document.getElementById(id);
const experiment = byId('experiment');
const fitting = byId('fitting');
const scoreTable = byId('scores');
const trainColor = '#1162b6';
const testColor = '#a3490c';
const fitColor = '#6040ae';
let generated;
let sourceCurve;
let results = [];
let selectedDegree;
let worker;
let revealed = false;
let errorX;
let runStatus = '';
let splitProblem = '';

function readSettings() {
  const data = new FormData(experiment);
  return {
    source: data.get('source'), coverage: data.get('coverage'), noise: data.get('noise'),
    count: Number(data.get('count')), seed: Number(data.get('seed')),
    scale: Number(data.get('scale')), fraction: Number(data.get('fraction')), split: data.get('split'),
  };
}

function setMessage(message, isError = false) {
  byId('message').textContent = message;
  byId('message').classList.toggle('error', isError);
}

function updateStatus() {
  const count = `${generated.training.length} training · ${generated.test.length} test`;
  const fit = results.find(result => result.degree === selectedDegree);
  const training = fit ? ` · Training MSE ${format(fit.trainingMse)}` : '';
  const test = fit && revealed ? ` · Test MSE ${format(fit.testMse)}` : '';
  setMessage(count + training + test + runStatus);
}

function format(value) {
  if (value === 0) return '0';
  if (Math.abs(value) >= 10000 || Math.abs(value) < 0.001) return value.toExponential(2);
  return Number(value.toPrecision(4)).toString();
}

function updateFitControls() {
  byId('stop').hidden = !worker;
  for (const button of fitting.querySelectorAll('button[type=submit]')) {
    button.disabled = Boolean(worker || splitProblem);
  }
}

function stopFit() {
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

function generate() {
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
  splitProblem = describeSplitProblem(next, settings);
  stopFit();
  sourceCurve = Array.from({ length: 401 }, (_, i) => {
    const x = i / 200 - 1;
    return [x, model.sourceValue(x, settings.source)];
  });
  results = [];
  selectedDegree = undefined;
  revealed = false;
  runStatus = splitProblem ? '' : ' · New data ready';
  renderResults();
  return true;
}

function fit(degree, sweep) {
  if (splitProblem) return;
  stopFit();
  const degrees = sweep ? Array.from({ length: degree + 1 }, (_, i) => i)
    : degree === 0 ? [0] : [0, degree];
  if (new Set(generated.training.map(([x]) => x)).size <= degree) {
    setMessage(`Degree ${degree} needs at least ${degree + 1} distinct training observations.`, true);
    return;
  }
  results = [];
  selectedDegree = undefined;
  runStatus = ` · Fitting 0 / ${degrees.length}`;
  renderResults();
  byId('no-fits').hidden = true;

  const workerSource = `
    const model = (${createModel.toString()})();
    onmessage = event => {
      try {
        model.fitModels(event.data, result => postMessage({ result }));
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
      selectedDegree = data.result.degree;
      runStatus = ` · Fitting ${results.length} / ${degrees.length}`;
      renderResults();
    } else if (data.done) {
      stopFit();
      runStatus = '';
      updateStatus();
    }
  };
  currentWorker.onerror = event => {
    if (worker !== currentWorker) return;
    showFitError(event.message || 'The browser could not start the calculation worker.');
  };
  currentWorker.postMessage({ training: generated.training, test: generated.test, degrees });
  updateFitControls();
}

function showFitError(message) {
  stopFit();
  runStatus = '';
  renderResults();
  setMessage(message, true);
}

function plot(canvas, xDomain, yDomain, xLabel, yLabel, xTicks, yTicks, yFormat = format) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  const area = { left: 66, right: width - 14, top: 12, bottom: height - 44 };
  const x = value => area.left + (value - xDomain[0]) / (xDomain[1] - xDomain[0]) * (area.right - area.left);
  const y = value => area.bottom - (value - yDomain[0]) / (yDomain[1] - yDomain[0]) * (area.bottom - area.top);
  context.font = '13px system-ui, sans-serif';
  context.fillStyle = '#465875';
  context.strokeStyle = '#e3ebf4';
  context.lineWidth = 1;

  for (const value of yTicks) {
    context.beginPath();
    context.moveTo(area.left, y(value));
    context.lineTo(area.right, y(value));
    context.stroke();
    context.textAlign = 'right';
    context.fillText(yFormat(value), area.left - 7, y(value) + 4);
  }
  context.strokeStyle = '#9badc3';
  context.strokeRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  context.textAlign = 'center';
  for (const value of xTicks) context.fillText(format(value), x(value), area.bottom + 17);
  context.fillText(xLabel, (area.right + area.left) / 2, height - 7);
  context.save();
  context.translate(13, (area.top + area.bottom) / 2);
  context.rotate(-Math.PI / 2);
  context.fillText(yLabel, 0, 0);
  context.restore();
  context.beginPath();
  context.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  context.clip();
  return { context, x, y, area };
}

function path({ context, x, y }, points, color, dashed = false) {
  context.beginPath();
  context.strokeStyle = color;
  context.lineWidth = 2.2;
  context.setLineDash(dashed ? [7, 4] : []);
  points.forEach(([a, b], i) => {
    if (i === 0) context.moveTo(x(a), y(b));
    else context.lineTo(x(a), y(b));
  });
  context.stroke();
  context.setLineDash([]);
}

function dots({ context, x, y }, points, color, diamond = false) {
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 1.4;
  for (const [a, b] of points) {
    const px = x(a);
    const py = y(b);
    context.beginPath();
    if (diamond) {
      context.moveTo(px, py - 4.5);
      context.lineTo(px + 4.5, py);
      context.lineTo(px, py + 4.5);
      context.lineTo(px - 4.5, py);
      context.closePath();
      context.stroke();
    } else {
      context.arc(px, py, 3.25, 0, 2 * Math.PI);
      context.fill();
    }
  }
}

function linearTicks(min, max) {
  const rough = (max - min) / 4;
  const factor = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * factor >= rough) || 10) * factor;
  const start = Math.floor(min / step);
  const end = Math.ceil(max / step);
  return Array.from({ length: end - start + 1 }, (_, i) => (start + i) * step);
}

function drawData() {
  const sample = revealed ? [...generated.training, ...generated.test] : generated.training;
  const values = [...sourceCurve, ...sample].map(point => point[1]);
  const ticks = linearTicks(Math.min(...values) - 0.01, Math.max(...values) + 0.01);
  const graph = plot(byId('data-plot'), [-1, 1], [ticks[0], ticks.at(-1)], 'x', 'y', [-1, -0.5, 0, 0.5, 1], ticks);
  const { context, x, area } = graph;
  if (generated.band) {
    context.fillStyle = '#ffead6';
    context.fillRect(x(generated.band[0]), area.top, x(generated.band[1]) - x(generated.band[0]), area.bottom - area.top);
  }
  path(graph, sourceCurve, '#657690', true);
  const fit = results.find(result => result.degree === selectedDegree);
  if (fit) path(graph, fit.curve, fitColor);
  dots(graph, generated.training, trainColor);
  if (revealed) dots(graph, generated.test, testColor, true);
}

function drawErrors() {
  const log = byId('log-scale').checked;
  const training = results.map(fit => [fit.degree + 1, fit.trainingMse]);
  const test = revealed ? results.map(fit => [fit.degree + 1, fit.testMse]) : [];
  const values = [...training, ...test].map(point => point[1]).filter(Number.isFinite);
  const maxCount = Math.max(2, ...training.map(point => point[0]));
  const xStep = Math.ceil((maxCount - 1) / 5);
  const xTicks = [];
  for (let count = 1; count < maxCount; count += xStep) xTicks.push(count);
  xTicks.push(maxCount);

  const positive = values.filter(value => value > 0);
  const high = positive.length ? Math.ceil(Math.log10(Math.max(...positive))) : 0;
  const low = Math.max(-310, Math.min(high - 2, positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -2));
  const transform = value => Math.max(low, Math.log10(value));
  const exponentStep = Math.ceil((high - low) / 5);
  const logTicks = Array.from({ length: Math.floor((high - low) / exponentStep) + 1 }, (_, i) => low + i * exponentStep);
  const yTicks = log ? logTicks : linearTicks(0, Math.max(0, ...values) || 1);
  const graph = plot(byId('error-plot'), [1, maxCount], [yTicks[0], log ? high : yTicks.at(-1)],
    'Fitted parameters', log ? 'MSE (log)' : 'MSE', xTicks, yTicks,
    log ? value => format(10 ** value) : format);
  const formatSeries = points => points.filter(([, value]) => Number.isFinite(value))
    .map(([count, value]) => [count, log ? transform(value) : value]);
  const selectedX = graph.x(selectedDegree + 1);
  if (selectedDegree !== undefined) {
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

function selectDegree(degree) {
  selectedDegree = degree;
  byId('fit-degree').textContent = selectedDegree === undefined ? '' : `(degree ${selectedDegree})`;
  document.querySelector('.fit-key').hidden = selectedDegree === undefined;
  for (const button of scoreTable.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.degree) === degree));
  }
  drawData();
  drawErrors();
  updateStatus();
}

function renderResults() {
  const splitNotice = byId('split-problem');
  splitNotice.textContent = splitProblem;
  splitNotice.hidden = !splitProblem;
  byId('band-key').hidden = !generated.band;
  byId('reveal').disabled = !generated.test.length;
  byId('no-fits').hidden = Boolean(splitProblem || results.length || worker);
  byId('reveal').setAttribute('aria-pressed', String(revealed));
  byId('reveal').textContent = revealed ? 'Hide test results' : 'Reveal test results';
  byId('test-key').hidden = !revealed;
  byId('test-line').hidden = !revealed;
  scoreTable.replaceChildren();
  for (const { degree, trainingMse, testMse } of results) {
    const row = scoreTable.insertRow();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.degree = degree;
    button.textContent = degree;
    button.setAttribute('aria-label', `Show degree ${degree} fit`);
    row.insertCell().append(button);
    row.insertCell().textContent = degree + 1;
    row.insertCell().textContent = format(trainingMse);
    row.insertCell().textContent = revealed ? format(testMse) : 'Hidden';
  }
  selectDegree(selectedDegree);
}

experiment.addEventListener('submit', event => {
  event.preventDefault();
  generate();
});
experiment.addEventListener('invalid', event => {
  const field = event.target.labels?.[0]?.textContent.trim() || 'Experiment setting';
  generationError(`Check “${field}”. ${event.target.validationMessage}`);
}, true);
experiment.addEventListener('input', () => generationError(''));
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
  if (event.target.matches('button[data-degree]')) selectDegree(Number(event.target.dataset.degree));
});
byId('error-plot').addEventListener('click', event => {
  if (!results.length) return;
  const closest = results.reduce((a, b) =>
    Math.abs(errorX(a.degree + 1) - event.offsetX) <= Math.abs(errorX(b.degree + 1) - event.offsetX) ? a : b);
  selectDegree(closest.degree);
});
new ResizeObserver(() => {
  if (!generated) return;
  drawData();
  drawErrors();
}).observe(document.querySelector('.results'));

if (generate()) fit(fitting.elements.degree.valueAsNumber, true);
