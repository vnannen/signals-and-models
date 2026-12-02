'use strict';

const settings = document.getElementById('forecast-settings');
const scores = document.getElementById('forecast-scores');
const reveal = document.getElementById('forecast-reveal');
const csvMode = () => settings.elements.mode.value === 'csv';
const calendarLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const hourLabel = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
let imported;
let forecastDates;
let training;
let testSample;
let forecasts;
let selection = 3;
let revealed = false;
const forecastFields = settings.querySelectorAll('input:not([type="file"]), select');
let applied;
const fileField = settings.elements.series;
const commitButton = document.getElementById('forecast-submit');
const showForecastEdits = panelEdits(settings, () => settings.requestSubmit(), discardForecastEdits);

function refreshDraft() {
  const dirty = Boolean(applied && (JSON.stringify(fieldValues(forecastFields)) !== JSON.stringify(applied.fields)
    || fileField.files[0] !== applied.file));
  showForecastEdits(dirty, !commitButton.disabled && settings.matches(':valid'));
}

function discardForecastEdits() {
  restoreFields(forecastFields, applied.fields);
  const files = new DataTransfer();
  if (applied.file) files.items.add(applied.file);
  fileField.files = files.files;
  imported = applied.data;
  configureMode();
  settings.elements.theta.disabled = settings.elements.source.value === 'ar';
  const notice = document.getElementById('import-status');
  notice.textContent = applied.notice;
  notice.hidden = !csvMode() || !applied.notice;
  updateCutoff();
  showForecastError();
  refreshDraft();
}

function drawForecast() {
  const cutoff = training.length;
  const horizon = testSample.length;
  const visible = revealed ? [...training, ...testSample] : training;
  const estimates = forecasts[selection].forecast;
  const values = [...visible, ...estimates];
  const extent = values.reduce(([min, max], value) =>
    [Math.min(min, value), Math.max(max, value)], [Infinity, -Infinity]);
  const ticks = linearTicks(extent[0] - 0.01, extent[1] + 0.01);
  const lastStep = cutoff + horizon;
  const timeStep = Math.ceil(lastStep / 5);
  const times = [1];
  for (let t = timeStep; t < lastStep - timeStep / 3; t += timeStep) times.push(t);
  times.push(lastStep);
  const label = forecastDates && forecastDates.at(-1) - forecastDates[0] < 86400000 ? hourLabel : calendarLabel;
  const stepLabel = forecastDates ? step => label.format(forecastDates[step - 1]) : format;
  const graph = plot(document.getElementById('forecast-plot'), [0.5, lastStep + 0.5], [ticks[0], ticks.at(-1)],
    forecastDates ? 'Date' : 'Time step', 'Value', times, ticks, format, stepLabel);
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
  const cutoff = forecastDates ? ` · Test starts ${displayTimestamp(forecastDates[training.length])}` : '';
  document.getElementById('forecast-status').textContent =
    `${training.length} training steps · ${testSteps}${cutoff} · Showing ${name}`;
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

function displayTimestamp(time) {
  const iso = new Date(time).toISOString();
  return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 16).replace('T', ' ');
}

function showForecastError(message = '') {
  const output = document.getElementById('forecast-error');
  output.textContent = message;
  output.hidden = !message;
}

function updateCutoff() {
  const { training: inSample, horizon } = settings.elements;
  const steps = inSample.valueAsNumber;
  const count = csvMode() && imported ? imported.values.length : 0;
  inSample.max = count ? count - 1 : 500;
  horizon.max = count && Number.isInteger(steps) && steps < count ? count - steps : 200;
  const testStart = count ? imported.times[steps] : undefined;
  document.getElementById('cutoff-note').textContent = testStart === undefined
    ? 'All forecasts start after the last training observation.'
    : `Test starts ${displayTimestamp(testStart)}. All models forecast from this cutoff.`;
}

async function readCsv() {
  showForecastError();
  const fileInput = settings.elements.series;
  const file = fileInput.files[0];
  const notice = document.getElementById('import-status');
  const button = document.getElementById('forecast-submit');
  imported = undefined;
  notice.hidden = true;
  button.disabled = true;
  if (!file) return;
  try {
    const data = parseSeriesCsv(await file.text());
    if (!csvMode() || file !== fileInput.files[0]) return;
    imported = data;
    const length = data.values.length;
    const cutoff = Math.max(20, Math.floor(length * 0.8));
    settings.elements.training.value = cutoff;
    settings.elements.horizon.value = length - cutoff;
    const hourly = data.cadence === 3600000;
    const daily = data.cadence === 86400000;
    settings.elements.period.value = hourly && cutoff >= 336 ? 168
      : hourly && cutoff >= 48 ? 24
      : daily ? 7 : 0;
    notice.textContent = `${length} observations · ${data.cadence / 60000} minutes per step`;
    notice.hidden = false;
    updateCutoff();
  } catch (error) {
    if (csvMode() && file === fileInput.files[0]) showForecastError(error.message);
  } finally {
    button.disabled = csvMode() && !imported;
    refreshDraft();
  }
}

function runForecasts() {
  showForecastError();
  const data = new FormData(settings);
  const cutoff = Number(data.get('training'));
  const horizon = Number(data.get('horizon'));
  try {
    let series;
    if (csvMode()) {
      if (!imported) throw new Error('Choose a valid series CSV.');
      if (cutoff + horizon > imported.values.length) {
        throw new Error(`Only ${imported.values.length - cutoff} observations follow this training cutoff. Shorten the test window.`);
      }
      series = imported.values;
    } else {
      const uniform = createModel().randomSequence(Number(data.get('seed')));
      series = generateSeries({
        count: cutoff + horizon, phi: Number(data.get('phi')),
        theta: data.get('source') === 'ar' ? 0 : Number(data.get('theta')),
        scale: Number(data.get('scale')),
      }, uniform);
    }
    const nextTraining = series.slice(0, cutoff);
    const nextTest = series.slice(cutoff, cutoff + horizon);
    const nextForecasts = compareForecasts(nextTraining, nextTest, Number(data.get('period')));
    training = nextTraining;
    testSample = nextTest;
    forecasts = nextForecasts;
    forecastDates = csvMode() ? imported.times.slice(0, cutoff + horizon) : undefined;
    selection = csvMode() && forecasts.length > 4 ? forecasts.length - 1 : 3;
    revealed = false;
    applied = { fields: fieldValues(forecastFields), data: imported, file: fileField.files[0],
      notice: document.getElementById('import-status').textContent };
    refreshDraft();
    renderForecasts();
  } catch (error) {
    showForecastError(error.message);
  }
}

settings.addEventListener('submit', event => {
  event.preventDefault();
  runForecasts();
});
function configureMode() {
  const csv = csvMode();
  const fileFields = document.getElementById('csv-fields');
  const simulation = document.getElementById('simulation-fields');
  const button = document.getElementById('forecast-submit');
  fileFields.disabled = fileFields.hidden = !csv;
  simulation.disabled = simulation.hidden = csv;
  button.textContent = csv ? 'Fit and forecast' : 'Generate and forecast';
  button.disabled = csv && !imported;
}
settings.elements.mode.addEventListener('change', () => {
  showForecastError();
  configureMode();
  if (csvMode()) {
    readCsv();
  } else {
    settings.elements.training.value = Math.min(500, settings.elements.training.valueAsNumber || 100);
    settings.elements.horizon.value = Math.min(200, settings.elements.horizon.valueAsNumber || 15);
    settings.elements.period.value = 0;
    updateCutoff();
  }
});
settings.addEventListener('input', refreshDraft);
settings.addEventListener('change', refreshDraft);
settings.elements.series.addEventListener('change', readCsv);
settings.elements.training.addEventListener('input', updateCutoff);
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
