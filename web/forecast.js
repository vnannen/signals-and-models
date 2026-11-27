'use strict';

const settings = document.getElementById('forecast-settings');
const scores = document.getElementById('forecast-scores');
const reveal = document.getElementById('forecast-reveal');
let training;
let testSample;
let forecasts;
let selection = 3;
let revealed = false;

function drawForecast() {
  const cutoff = training.length;
  const horizon = testSample.length;
  const visible = revealed ? [...training, ...testSample] : training;
  const estimates = forecasts[selection].forecast;
  const values = [...visible, ...estimates];
  const ticks = linearTicks(Math.min(...values) - 0.01, Math.max(...values) + 0.01);
  const lastStep = cutoff + horizon;
  const timeStep = Math.ceil(lastStep / 5);
  const times = [1];
  for (let t = timeStep; t < lastStep - timeStep / 3; t += timeStep) times.push(t);
  times.push(lastStep);
  const graph = plot(document.getElementById('forecast-plot'), [0.5, lastStep + 0.5], [ticks[0], ticks.at(-1)],
    'Time step', 'Value', times, ticks);
  const { context, x, area } = graph;
  context.fillStyle = '#ffead6';
  context.fillRect(x(cutoff + 0.5), area.top, area.right - x(cutoff + 0.5), area.bottom - area.top);
  path(graph, training.map((value, i) => [i + 1, value]), '#1162b6');
  const future = estimates.map((value, i) => [cutoff + 1 + i, value]);
  path(graph, future, '#6040ae', true);
  dots(graph, future, '#6040ae');
  if (revealed) dots(graph, testSample.map((value, i) => [cutoff + 1 + i, value]), '#a3490c', true);
}

function selectForecast(index) {
  selection = index;
  for (const button of scores.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.index) === selection));
  }
  const { name } = forecasts[selection];
  const testSteps = testSample.length === 1 ? '1 test step' : `${testSample.length} test steps`;
  document.getElementById('forecast-status').textContent =
    `${training.length} training steps · ${testSteps} · Showing ${name}`;
  drawForecast();
}

function renderForecasts() {
  reveal.setAttribute('aria-pressed', String(revealed));
  reveal.textContent = revealed ? 'Hide test results' : 'Reveal test results';
  document.getElementById('forecast-test-key').hidden = !revealed;
  scores.replaceChildren();
  forecasts.forEach(({ name, phi, theta, trainingMse, testMse }, index) => {
    const row = scores.insertRow();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    button.textContent = name;
    row.insertCell().append(button);
    row.insertCell().textContent = phi === undefined ? '—' : format(phi);
    row.insertCell().textContent = theta === undefined ? '—' : format(theta);
    row.insertCell().textContent = format(trainingMse);
    row.insertCell().textContent = revealed ? format(testMse) : 'Hidden';
  });
  selectForecast(selection);
}

function runForecasts() {
  const errorNotice = document.getElementById('forecast-error');
  errorNotice.hidden = true;
  const data = new FormData(settings);
  const cutoff = Number(data.get('training'));
  const horizon = Number(data.get('horizon'));
  try {
    const uniform = createModel().randomSequence(Number(data.get('seed')));
    const series = generateSeries({
      count: cutoff + horizon, phi: Number(data.get('phi')),
      theta: data.get('source') === 'ar' ? 0 : Number(data.get('theta')),
      scale: Number(data.get('scale')),
    }, uniform);
    const nextTraining = series.slice(0, cutoff);
    const nextTest = series.slice(cutoff);
    const nextForecasts = compareForecasts(nextTraining, nextTest);
    training = nextTraining;
    testSample = nextTest;
    forecasts = nextForecasts;
    revealed = false;
    renderForecasts();
  } catch (error) {
    errorNotice.textContent = error.message;
    errorNotice.hidden = false;
  }
}

settings.addEventListener('submit', event => {
  event.preventDefault();
  runForecasts();
});
settings.elements.source.addEventListener('change', () => {
  settings.elements.theta.disabled = settings.elements.source.value === 'ar';
});
reveal.addEventListener('click', () => {
  revealed = !revealed;
  renderForecasts();
});
scores.addEventListener('click', event => {
  if (event.target.matches('button[data-index]')) selectForecast(Number(event.target.dataset.index));
});
new ResizeObserver(() => {
  if (forecasts) drawForecast();
}).observe(document.querySelector('.results'));

runForecasts();
