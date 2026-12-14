'use strict';

const element = id => document.getElementById(id);
const settings = element('forecast-settings');
const scores = element('forecast-scores');
const reveal = element('forecast-reveal');
const metric = element('forecast-metric');
const horizons = element('forecast-horizons');
const historyToggle = element('forecast-history');
const input = settings.elements;
const fileField = input.series;
const csvMode = () => input.mode.value === 'csv';
const forecastFields = settings.querySelectorAll('input:not([type="file"]), select');
const showForecastEdits = panelEdits(settings, () => settings.requestSubmit(), discardForecastEdits);
const engine = createModel();
const weekHours = 7 * 24;
const campusData = generateCampusDemand(12 * weekHours, engine.randomSequence(23));
let week = 5;
let imported, applied, forecastDates, training, testSample, forecasts;
let windows, shownSteps, selection, firstChoice;
let revealed = false;

function refreshDraft() {
  const dirty = Boolean(applied && (JSON.stringify(fieldValues(forecastFields)) !== JSON.stringify(applied.fields)
    || fileField.files[0] !== applied.file));
  const valid = settings.matches(':valid') && (!csvMode() || Boolean(imported));
  showForecastEdits(dirty, valid, dirty && csvMode() ? 'Fit and forecast' : '');
  element('forecast-new').hidden = dirty || input.mode.value !== 'synthetic';
}

function discardForecastEdits() {
  restoreFields(forecastFields, applied.fields);
  const files = new DataTransfer();
  if (applied.file) files.items.add(applied.file);
  fileField.files = files.files;
  imported = applied.data;
  configureMode();
  const notice = element('import-status');
  notice.textContent = applied.notice;
  notice.hidden = !csvMode() || !applied.notice;
  updateCutoff();
  showForecastError();
  refreshDraft();
}

function displayTimestamp(time) {
  const iso = new Date(time).toISOString();
  return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 16).replace('T', ' ');
}

function drawForecast() {
  const campus = applied.mode === 'campus';
  const history = plotForecast(element('forecast-plot'), {
    training, actual: testSample, forecasts, selection, steps: shownSteps, dates: forecastDates,
    campus, allHistory: historyToggle.checked, revealed,
  });
  const test = testSample.length === 1 ? '1 test step' : testSample.length + ' test steps';
  const cutoff = forecastDates ? ' · Test starts ' + displayTimestamp(forecastDates[training.length]) : '';
  element('forecast-status').textContent = campus
    ? `Week ${week} starts at the dashed line · Showing ${history} of ${training.length} training hours`
    : `${training.length} training steps · ${test}${cutoff} · Showing ${history} training steps`;
  element('forecast-plot').setAttribute('aria-label',
    `${forecasts[selection].name}, ${shownSteps} forecast steps from a single cutoff. ${revealed ? 'Actual readings shown.' : 'Actual readings hidden.'}`);
}

function windowLabel(steps, hourly = applied.hourly) {
  if (hourly && steps === weekHours) return '7 days';
  const unit = hourly ? 'hour' : 'step';
  return steps + ' ' + unit + (steps === 1 ? '' : 's');
}

function explainForecast() {
  const {name, phi = 0, theta = 0, forecast, period} = forecasts[selection];
  const explanations = {
    'Training mean': 'Use the average of all training readings at every future step.',
    'Last observation': 'Keep the last measured value constant for the entire forecast.',
    'Repeat yesterday': 'Use the last 24 readings again each day.' + (applied.mode === 'campus' ? ' Would Sunday’s pattern hold on Monday?' : ''),
    'Daily average': 'Average each hour across all training days. Every day gets the same 24-hour profile.',
    'Repeat last week': 'Copy the last seven days, matching both the day of the week and the hour.',
    'Weekly average': 'Average the readings from the same hour and weekday in previous weeks.',
    'Repeat last cycle': `Copy the last ${period} readings, then repeat that cycle.`,
    'Seasonal average': `Average each position in the ${period}-step cycle across the training history.`,
    'AR(1)': `Use the last reading. Each step multiplies its distance from the fitted long-run level by φ = ${format(phi)}.`,
    'ARMA(1,1)': `Use the last reading (φ = ${format(phi)}) and the last prediction error (θ = ${format(theta)}). Future shocks have expected value zero.`,
  };
  element('forecast-rule').textContent = name;
  element('forecast-model-key').textContent = name;
  element('forecast-explanation').textContent = explanations[name];
  const unit = applied.mode === 'campus' ? ' kW' : '';
  const next = applied.hourly ? 'Next hour' : 'Next step';
  const reading = value => Math.abs(value) >= 1e4 && Math.abs(value) < 1e7
    ? Math.round(value).toLocaleString('en-GB') : format(value);
  element('forecast-first').textContent = `${next}  ${reading(forecast[0])}${unit}`
    + (revealed ? ` · Actual  ${reading(testSample[0])}${unit}` : '');
}

function selectForecast(index) {
  selection = index;
  for (const button of scores.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.index) === selection));
  }
  explainForecast();
  drawForecast();
}

function showFeedback() {
  const pick = element('forecast-pick');
  pick.hidden = !revealed;
  if (!revealed) {
    element('forecast-prompt').textContent = 'Make a prediction';
    element('forecast-feedback').textContent = 'Select a model in the table to preview its forecast. Choose the one you trust, then reveal the test readings.';
    pick.textContent = '';
    return;
  }
  const winners = steps => forecasts.filter(m => m.errors[steps].mse === applied.minimum[steps]).map(m => m.name);
  const first = winners(1), last = winners(testSample.length);
  const firstLabel = applied.hourly ? 'the first hour' : 'the first step';
  const full = windowLabel(testSample.length);
  element('forecast-prompt').textContent = 'What happened?';
  let feedback;
  if (windows.every(h => winners(h).length === forecasts.length)) {
    feedback = 'All models tied at every forecast length. Can you explain why?';
  } else if (first.length === 1 && last.length === 1) {
    feedback = testSample.length === 1 ? `${first[0]} was closest on this step.`
      : first[0] === last[0] ? `${first[0]} won both ${firstLabel} and the full ${full}.`
      : `${first[0]} was closest for ${firstLabel}. ${last[0]} had the lowest error over all ${full}.`;
  } else {
    feedback = 'Some models tied. The check marks show every model with the lowest error in each column.';
  }
  if (applied.mode === 'campus') {
    feedback += week < campusData.length / weekHours
      ? ' Will the same models win next week?'
      : ' Which result held up across weeks?';
  }
  element('forecast-feedback').textContent = feedback;
  const picked = forecasts[firstChoice];
  const rank = 1 + forecasts.filter(m => m.errors[shownSteps].mse < picked.errors[shownSteps].mse).length;
  pick.textContent = `Your first choice, ${picked.name}, ranks ${rank} of ${forecasts.length} over ${windowLabel(shownSteps)}.`;
}

function renderForecasts() {
  const campus = applied.mode === 'campus';
  reveal.setAttribute('aria-pressed', String(revealed));
  reveal.textContent = revealed ? 'Hide test' : 'Reveal test';
  element('forecast-test-key').hidden = !revealed;
  element('forecast-title').textContent = campus ? 'Campus power (kW)' : 'Series and forecasts';
  element('forecast-week').textContent = `Week ${week} · Monday, 00:00`;
  element('forecast-previous').disabled = week === 5;
  element('forecast-next').disabled = week === campusData.length / weekHours;
  const columns = element('forecast-columns');
  columns.replaceChildren();
  for (const title of ['Model', 'Training', ...windows.map(h => windowLabel(h))]) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = title;
    columns.append(th);
  }
  horizons.hidden = windows.length === 1;
  for (const button of horizons.children) {
    const selected = Number(button.dataset.steps) === shownSteps;
    button.setAttribute('aria-pressed', String(selected));
    columns.cells[2 + windows.indexOf(Number(button.dataset.steps))].classList.toggle('shown-window', selected);
  }
  scores.replaceChildren();
  const rmse = metric.value === 'rmse';
  forecasts.forEach(({name, trainingMse, errors}, index) => {
    const row = scores.insertRow();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    button.textContent = name;
    row.insertCell().append(button);
    row.insertCell().textContent = format(rmse ? Math.sqrt(trainingMse) : trainingMse);
    for (const h of windows) {
      const cell = row.insertCell();
      cell.dataset.steps = h;
      cell.classList.toggle('shown-window', h === shownSteps);
      cell.textContent = revealed ? format(errors[h][metric.value]) : '—';
      if (!revealed) {
        cell.classList.add('unrevealed');
        cell.setAttribute('aria-label', 'Test score hidden');
      }
      if (revealed && errors[h].mse === applied.minimum[h]) {
        cell.classList.add('lowest');
        cell.setAttribute('aria-label', cell.textContent + ', lowest error');
      }
    }
  });
  const units = campus ? (rmse ? ' in kW' : ' in kW²') : '';
  const example = applied.hourly && testSample.length >= 24
    ? 'The 24-hour score covers the entire first day.' : 'Each test score starts at the same cutoff.';
  element('forecast-score-note').textContent = metric.value.toUpperCase() + units + ' · ' + example
    + (revealed ? ' A check marks the lowest error in each test column.' : ' Reveal the test readings to see the scores.');
  const lag = Math.max(1, ...applied.periods);
  element('forecast-training-note').textContent =
    `Training error uses fitted values from step ${lag + 1} through ${training.length}, using the same span for all models. During fitting, models can use the preceding observations. After the cutoff they cannot see new readings.`;
  const ar = forecasts.find(m => m.name === 'AR(1)');
  const arma = forecasts.find(m => m.name === 'ARMA(1,1)');
  element('forecast-coefficients').textContent =
    `AR(1) fitted φ = ${format(ar.phi)}. ARMA(1,1) fitted φ = ${format(arma.phi)} and θ = ${format(arma.theta)}.`;
  selectForecast(selection);
  showFeedback();
}

function showForecastError(message = '') {
  const output = element('forecast-error');
  output.textContent = message;
  output.hidden = !message;
}

function updateCutoff() {
  const steps = input.training.valueAsNumber;
  const count = csvMode() && imported ? imported.values.length : 0;
  input.training.max = count ? count - 1 : 500;
  input.horizon.max = count && Number.isInteger(steps) && steps < count ? count - steps : 200;
  const testStart = count ? imported.times[steps] : undefined;
  element('cutoff-note').textContent = testStart === undefined
    ? 'All forecasts start after the last training observation.'
    : `Test starts ${displayTimestamp(testStart)}. All models forecast from this cutoff.`;
  element('cycle-note').textContent = csvMode() && imported?.cadence === 3600000
    ? 'Use 24 for a daily cycle or 168 to compare daily and weekly forecasts. Use 0 for neither.'
    : 'Enter a repeating cycle in steps, or 0 for no seasonal models.';
}

async function readCsv() {
  showForecastError();
  const file = fileField.files[0];
  const notice = element('import-status');
  imported = undefined;
  notice.hidden = true;
  refreshDraft();
  if (!file) return;
  try {
    const data = parseSeriesCsv(await file.text());
    if (!csvMode() || file !== fileField.files[0]) return;
    imported = data;
    const length = data.values.length;
    const cutoff = Math.max(20, Math.floor(length * 0.8));
    input.training.value = cutoff;
    input.horizon.value = length - cutoff;
    const hourly = data.cadence === 3600000;
    input.period.value = hourly && cutoff >= 336 ? 168
      : hourly && cutoff >= 48 ? 24 : data.cadence === 86400000 ? 7 : 0;
    notice.textContent = `${length} observations · ${data.cadence / 60000} minutes per step`;
    notice.hidden = false;
    updateCutoff();
  } catch (error) {
    if (csvMode() && file === fileField.files[0]) showForecastError(error.message);
  } finally {
    refreshDraft();
  }
}

function runForecasts(nextWeek = week) {
  showForecastError();
  const mode = input.mode.value;
  const campus = mode === 'campus';
  const cutoff = campus ? 4 * weekHours : input.training.valueAsNumber;
  const horizon = campus ? weekHours : input.horizon.valueAsNumber;
  const hourly = campus || (csvMode() && imported?.cadence === 3600000);
  const period = campus || (hourly && input.period.valueAsNumber === 168) ? [24, 168] : input.period.valueAsNumber;
  try {
    let series;
    if (campus) {
      series = campusData.slice((nextWeek - 5) * weekHours, nextWeek * weekHours);
    } else if (csvMode()) {
      if (!imported) throw new Error('Choose a valid series CSV.');
      if (cutoff + horizon > imported.values.length) throw new Error('Shorten the test window to fit this series.');
      series = imported.values;
    } else {
      series = generateSeries({
        count: cutoff + horizon, phi: input.phi.valueAsNumber,
        theta: input.source.value === 'ar' ? 0 : input.theta.valueAsNumber,
        scale: input.scale.valueAsNumber,
      }, engine.randomSequence(input.seed.valueAsNumber));
    }
    const nextTraining = series.slice(0, cutoff);
    const nextTest = series.slice(cutoff, cutoff + horizon);
    const models = compareForecasts(nextTraining, nextTest, period);
    const middle = hourly && horizon > 24 ? 24 : Math.ceil(horizon / 5);
    const lengths = [...new Set([1, middle, horizon])];
    for (const rule of models) {
      rule.errors = Object.fromEntries(lengths.map(h => [h, forecastErrors(nextTest, rule.forecast, h)]));
    }
    const minimum = Object.fromEntries(lengths.map(h => [h, Math.min(...models.map(m => m.errors[h].mse))]));
    const moving = campus && applied?.mode === 'campus';
    if (!moving) {
      selection = campus ? 4 : csvMode() && models.length > 4 ? models.length - 1 : 3;
      shownSteps = horizon;
      historyToggle.checked = false;
      metric.value = campus ? 'rmse' : 'mse';
    }
    week = nextWeek;
    training = nextTraining;
    testSample = nextTest;
    forecasts = models;
    forecastDates = csvMode() ? imported.times.slice(0, cutoff + horizon) : undefined;
    windows = lengths;
    horizons.replaceChildren(...windows.map(h => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.steps = h;
      button.textContent = windowLabel(h, hourly);
      return button;
    }));
    revealed = false;
    firstChoice = undefined;
    applied = {mode, hourly, minimum, periods: Array.isArray(period) ? period : [period],
      fields:fieldValues(forecastFields), data:imported, file:fileField.files[0], notice:element('import-status').textContent};
    refreshDraft();
    renderForecasts();
  } catch (error) {
    showForecastError(error.message);
  }
}

function configureMode() {
  const mode = input.mode.value;
  element('campus-fields').hidden = mode !== 'campus';
  for (const [id, hidden] of [['simulation-fields', mode !== 'synthetic'], ['csv-fields', mode !== 'csv'], ['cutoff-fields', mode === 'campus']]) {
    const group = element(id);
    group.disabled = group.hidden = hidden;
  }
  input.theta.disabled = input.source.value === 'ar';
  updateCutoff();
}

settings.addEventListener('submit', event => {
  event.preventDefault();
  if (settings.classList.contains('has-edits')) runForecasts();
});
input.mode.addEventListener('change', () => {
  showForecastError();
  if (input.mode.value === 'synthetic' && applied.mode !== 'synthetic') {
    input.training.value = 100;
    input.horizon.value = 15;
    input.period.value = 0;
  }
  configureMode();
  if (csvMode()) readCsv();
  else if (applied.mode === input.mode.value) discardForecastEdits();
  else if (settings.reportValidity()) runForecasts();
});
settings.addEventListener('input', refreshDraft);
settings.addEventListener('change', refreshDraft);
fileField.addEventListener('change', readCsv);
input.training.addEventListener('input', updateCutoff);
input.source.addEventListener('change', configureMode);
element('forecast-new').addEventListener('click', () => {
  input.seed.value = engine.freshSeed(new Set([input.seed.valueAsNumber]));
  runForecasts();
});
element('forecast-next').addEventListener('click', () => runForecasts(week + 1));
element('forecast-previous').addEventListener('click', () => runForecasts(week - 1));
reveal.addEventListener('click', () => {
  if (firstChoice === undefined) firstChoice = selection;
  revealed = !revealed;
  renderForecasts();
});
scores.addEventListener('click', event => {
  const button = event.target.closest('button[data-index]');
  if (button) selectForecast(Number(button.dataset.index));
});
horizons.addEventListener('click', event => {
  const button = event.target.closest('button[data-steps]');
  if (!button) return;
  shownSteps = Number(button.dataset.steps);
  renderForecasts();
});
metric.addEventListener('change', renderForecasts);
historyToggle.addEventListener('change', drawForecast);
new ResizeObserver(() => {
  if (forecasts) drawForecast();
}).observe(element('forecast-plot'));

configureMode();
runForecasts();
