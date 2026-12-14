const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const test = require('node:test');
const {chromium} = require('../desktop/node_modules/playwright-core');
const {createModel} = require('../web/model.js');
const {generateCampusDemand, compareForecasts, forecastErrors} = require('../web/forecast-models.js');

const root = process.env.VIEWER_ROOT || path.resolve(__dirname, '..');
const steps = [1, 24, 168];
const names = ['Training mean', 'Last observation', 'AR(1)', 'ARMA(1,1)',
  'Repeat yesterday', 'Daily average', 'Repeat last week', 'Weekly average'];
const series = generateCampusDemand(2016, createModel().randomSequence(23));

function reference(start) {
  const training = series.slice(start, start + 672);
  const actual = series.slice(start + 672, start + 840);
  return {training, actual, models:compareForecasts(training, actual, [24, 168])};
}

test('the campus lesson compares fixed-cutoff forecasts by hour, day and week offline', async t => {
  const browser = await chromium.launch({executablePath:process.env.VIEWER_CHROME});
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true, viewport:{width:1280, height:720}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  const get = id => page.locator('#forecast-' + id);
  const model = name => get('scores').getByRole('button', {name, exact:true});
  const horizon = n => get('horizons').locator('button[data-steps="' + n + '"]');
  const data = () => page.evaluate(() => ({
    training, actual:testSample, predictions:Object.fromEntries(forecasts.map(f => [f.name, f.forecast])),
  }));
  function matchSeries(actual, expected, label) {
    assert.equal(actual.length, expected.length, label);
    assert.ok(actual.every((value, i) => Math.abs(value - expected[i]) < 1e-8), label);
  }
  async function checkWindow(expected) {
    const current = await data();
    matchSeries(current.training, expected.training, 'four weeks of training');
    matchSeries(current.actual, expected.actual, 'the following week');
    for (const {name, forecast} of expected.models) matchSeries(current.predictions[name], forecast, name);
    return current;
  }
  async function checkScores(expected, metric, revealed) {
    assert.equal(await get('reveal').getAttribute('aria-pressed'), String(revealed));
    assert.equal(await get('test-key').isVisible(), revealed);
    assert.equal(await get('metric').inputValue(), metric);
    if (!revealed) {
      assert.equal(await get('scores').locator('.lowest').count(), 0);
      assert.equal(await get('pick').isVisible(), false);
    }
    const rows = await get('scores').locator('tr').evaluateAll((rows, steps) => rows.map(row => ({
      name:row.querySelector('button').textContent.trim(),
      cells:steps.map(n => row.querySelector('td[data-steps="' + n + '"]').innerText.trim()),
    })), steps);
    assert.deepEqual(rows.map(row => row.name).sort(), [...names].sort());
    for (const {name, cells} of rows) {
      const {forecast} = expected.models.find(m => m.name === name);
      for (const [i, text] of cells.entries()) {
        if (!revealed) {
          assert.equal(text, '—', name);
          continue;
        }
        const target = forecastErrors(expected.actual, forecast, steps[i])[metric];
        assert.equal(Number(text), Number(target.toPrecision(4)), name + ' at ' + steps[i] + ' hours');
      }
    }
    return rows;
  }
  // Inspect the coordinate system supplied to the actual canvas renderer.
  const axes = () => page.evaluate(() => {
    const original = plot;
    let frame;
    plot = (...args) => {
      if (args[0].id === 'forecast-plot') frame = {x:args[1], y:args[2], ticks:[args[5],args[6]]};
      return original(...args);
    };
    try { drawForecast(); } finally { plot = original; }
    return frame;
  });

  await page.goto(pathToFileURL(path.resolve(root, 'forecast.html')).href);
  assert.equal(await page.locator('#forecast-settings [name="mode"]').inputValue(), 'campus');
  assert.equal(await horizon(168).getAttribute('aria-pressed'), 'true');
  assert.ok(await get('previous').isDisabled());
  const first = reference(0);
  const initial = await checkWindow(first);
  await checkScores(first, 'rmse', false);
  const frame = await axes();
  assert.ok(frame && frame.y[0] < frame.y[1]);
  await model('Last observation').click();
  assert.deepEqual(await axes(), frame);
  await model('Weekly average').click();
  assert.deepEqual(await axes(), frame);
  await get('reveal').click();
  const originalScores = await checkScores(first, 'rmse', true);
  assert.deepEqual(await axes(), frame);
  const winners = () => get('scores').locator('.lowest').evaluateAll(cells => cells.map(cell =>
    [cell.dataset.steps, cell.closest('tr').querySelector('button').textContent]));
  assert.deepEqual(await winners(), [['1', 'ARMA(1,1)'], ['24', 'Weekly average'], ['168', 'Weekly average']]);
  await model('Last observation').click();
  assert.match(await get('pick').textContent(), /Weekly average, ranks 1 of 8 over 7 days/);
  await model('Weekly average').click();

  const windows = [];
  for (const n of steps) {
    await horizon(n).click();
    assert.equal(await horizon(n).getAttribute('aria-pressed'), 'true');
    assert.equal(await get('horizons').locator('[aria-pressed="true"]').count(), 1);
    assert.equal(await model('Weekly average').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await checkScores(first, 'rmse', true), originalScores);
    assert.deepEqual(await data(), initial);
    windows.push((await axes()).x);
  }
  assert.equal(new Set(windows.map(domain => domain.join(','))).size, 3);
  assert.deepEqual(windows.at(-1), frame.x);
  await get('metric').selectOption('mse');
  await checkScores(first, 'mse', true);
  assert.deepEqual(await data(), initial);
  await get('metric').selectOption('rmse');
  await get('next').click();
  const next = reference(168);
  assert.equal(await model('Weekly average').getAttribute('aria-pressed'), 'true');
  await checkWindow(next);
  await checkScores(next, 'rmse', false);
  await get('reveal').click();
  await checkScores(next, 'rmse', true);
  assert.deepEqual(await winners(), [['1', 'Last observation'], ['24', 'Daily average'], ['168', 'Weekly average']]);
  await get('previous').click();
  assert.equal(await model('Weekly average').getAttribute('aria-pressed'), 'true');
  await checkScores(first, 'rmse', false);
  assert.deepEqual(await data(), initial);
  await get('reveal').click();
  assert.deepEqual(await checkScores(first, 'rmse', true), originalScores);

  await page.setViewportSize({width:390, height:844});
  await model('Repeat yesterday').click();
  const mobile = await axes();
  await get('reveal').click();
  assert.deepEqual(await axes(), mobile);
  await checkScores(first, 'rmse', false);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  for (let week = 6; week <= 12; week++) {
    await get('next').click();
    await checkWindow(reference((week - 5) * 168));
    assert.equal(await get('next').isDisabled(), week === 12);
  }
  assert.deepEqual(errors, []);
});
