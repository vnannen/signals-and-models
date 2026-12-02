const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const { createModel } = require('../web/model.js');
const { medianOutliers } = require('../web/score-view.js');

test('compare, compress, exclude, export, and reopen the same classroom experiment offline', async t => {
  const { chromium } = require('../desktop/node_modules/playwright-core');
  const browser = await chromium.launch({executablePath: process.env.VIEWER_CHROME});
  t.after(() => browser.close());
  const context = await browser.newContext({offline: true, viewport: {width: 1366, height: 768}});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const local = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;
  const get = id => page.locator('#' + id);
  const summary = name => page.locator('#' + name + '-panel > summary');
  const field = name => page.locator('[name="' + name + '"]');
  async function selectedScores() {
    return Promise.all(['training-score', 'test-score', 'truth-score'].map(id => get(id).innerText()));
  }
  async function upload(data) {
    const next = page.waitForEvent('filechooser');
    await get('import-settings').click();
    await (await next).setFiles({name: 'seminar.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
  }
  async function download() {
    const next = page.waitForEvent('download');
    await get('export-settings').click();
    const stream = await (await next).createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  await page.goto(local('index.html'));
  const acceptSource = get('source-panel').getByRole('button', {name: 'Accept source', exact: true});
  assert.equal(await acceptSource.isVisible(), true);
  assert.equal(await get('source-panel').getByRole('button', {name: 'Discard changes'}).isVisible(), false);
  assert.ok((await acceptSource.boundingBox()).y < (await field('sourceType').boundingBox()).y);
  await field('waveCount').fill('');
  assert.equal(await acceptSource.isDisabled(), true);
  assert.equal(await get('use-source').isDisabled(), true);
  await field('waveCount').fill('5');
  await acceptSource.press('Enter');
  assert.match(await summary('measurement').innerText(), /^Measurements:/);
  assert.equal(await get('fit-sweep').innerText(), 'Compare models 0–20');
  assert.deepEqual(await get('error-zoom').locator('option').allTextContents(),
    ['Full range', 'Trim outer 10%', 'Trim outer 20%', 'Trim outer 50%']);
  await summary('split').click();
  await field('fraction').fill('40');
  await summary('measurement').click();
  await field('count').fill('120');
  await field('noise').selectOption('cauchy');
  await field('scale').fill('0.65');
  await page.locator('.seed-replay > summary').click();
  await get('replay-form').locator('input').fill('23');
  await summary('source').click();
  await field('waveCount').fill('2');
  await get('source-panel').getByRole('button', {name: 'Apply changes'}).click();
  assert.equal(await get('model-panel').getAttribute('open'), '');
  assert.equal(await get('training-count').innerText(), '72 training readings');
  assert.equal(await get('test-count').innerText(), '48 test readings');
  assert.match(await get('seed-display').textContent(), /seed 23/);
  assert.equal(await get('source-key').isVisible(), false);
  assert.equal(await get('test-key').isVisible(), false);
  await field('degree').fill('8');
  await get('fit-sweep').click();
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  const uncompressed = await selectedScores();
  await get('compress-outliers').click();
  assert.deepEqual(await selectedScores(), uncompressed);
  assert.equal(await get('compressed-key').innerText(), 'Compressed outliers (7)');
  await get('reveal').click();
  await get('reveal-source').click();
  assert.equal(await get('compressed-key').innerText(), 'Compressed outliers (12)');
  const borderMarkers = await page.evaluate(() => {
    const ctx = document.getElementById('data-plot').getContext('2d');
    const arc = ctx.arc, markers = [];
    ctx.arc = function(x, y, ...rest) {
      if (this.fillStyle === '#b62727') markers.push([x, y]);
      return arc.call(this, x, y, ...rest);
    };
    try { drawData(); } finally { ctx.arc = arc; }
    return {markers, left: dataArea.left, right: dataArea.right, top: dataArea.top, bottom: dataArea.bottom};
  });
  assert.equal(borderMarkers.markers.length, 12);
  for (const [px, py] of borderMarkers.markers) {
    assert.ok(px >= borderMarkers.left && px <= borderMarkers.right);
    assert.ok(py === borderMarkers.top + 3.5 || py === borderMarkers.bottom - 3.5);
  }
  await field('ignoreOutliers').check();
  assert.equal(await field('outlierPercent').inputValue(), '5');
  await field('outlierPercent').fill('100');
  assert.equal(await get('fit-sweep').isDisabled(), true);
  await field('outlierPercent').fill('10');
  await get('fit-sweep').click();
  await get('stop').waitFor({state:'hidden'});
  assert.equal(await get('training-count').innerText(), '65 used · 7 ignored');
  assert.equal(await get('test-count').innerText(), '48 test readings');
  await page.locator('#error-panel details summary').click();
  await page.click('#scores tr[data-level="3"] button');
  await page.locator('#error-panel details summary').click();
  await get('error-zoom').selectOption('20');
  await get('log-scale').uncheck();
  await get('full-fit').check();
  const scores = await selectedScores();
  const data = await download();
  assert.equal(data.exercise, 'curve-fitting');
  assert.equal(data.source.components.length, 2);
  assert.deepEqual(data.measurement, {count:120, noise:'cauchy', scale:0.65, seed:23});
  assert.deepEqual(data.split, {method:'random', testPercent:40});
  assert.deepEqual(data.model, {family:'polynomial', ignoreOutliers:true, outlierPercent:10, maximum:8});
  assert.equal(data.view.selectedLevel, 3);

  const engine = createModel(), raw = engine.measure({...data.measurement, source:data.source});
  const split = engine.splitObservations(raw.observations, {split:'random', fraction:40, seed:23});
  const retained = medianOutliers(split.training, 10).retained;
  engine.fitModels({training:retained, test:split.test, gapTargets:engine.gapReference(data.source, [[-1,1]]), degrees:[3]}, computed => {
    [computed.trainingMse,computed.testMse,computed.gapMse].forEach((value,i) =>
      assert.ok(Math.abs(value - Number(scores[i])) <= Math.abs(value)*0.0005));
  });

  await page.goto(local('missing-data.html'));
  await upload(data);
  await page.waitForURL(local('index.html'));
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  assert.deepEqual(await selectedScores(), scores);
  assert.deepEqual(await download(), data);
  assert.equal(await get('scores').locator('.score-rank.test').count(), 5);
  assert.equal(await get('scores').locator('.score-rank.source').count(), 5);
  await upload({...data, version: 400});
  await page.waitForFunction(() => document.getElementById('file-status').classList.contains('error'));
  assert.deepEqual(await selectedScores(), scores);

  for (const viewport of [{width:1366,height:768}, {width:1280,height:720}, {width:390,height:844}]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => window.scrollTo(0,0));
    const sizes = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      upper: document.getElementById('data-plot').clientHeight,
      lower: document.getElementById('error-plot').clientHeight,
      bottom: document.getElementById('error-panel').getBoundingClientRect().bottom
    }));
    assert.equal(sizes.width, viewport.width);
    assert.equal(sizes.upper, sizes.lower);
    if (viewport.width > 780) assert.ok(sizes.bottom <= viewport.height, JSON.stringify({viewport,sizes}));
  }
  await page.goto(local('missing-data.html'));
  await get('use-source').click();
  assert.equal(await get('training-count').innerText(), '63 training readings');
  assert.equal(await get('test-count').innerText(), '27 test readings');
  await summary('missing').click();
  await get('missing-percentage').fill('100');
  await get('continue-to-split').click();
  assert.equal(await get('missing-panel').getAttribute('open'), '');
  assert.match(await get('message').innerText(), /smaller mask/);
  await get('missing-percentage').fill('10');
  await get('continue-to-split').click();
  assert.equal(await get('model-panel').getAttribute('open'), '');
  // Reload a polynomial recipe from the other tab without exposing its clean preview.
  const poly = {...data, exercise:'missing-data', missingData:{pattern:'edges', percent:15},
    source:engine.sourcePreset('polynomial'), view:{...data.view, revealSource:false, revealTest:false}};
  await page.goto(local('index.html'));
  await upload(poly);
  await page.waitForURL(local('missing-data.html'));
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  await summary('source').click();
  assert.equal(await get('source-stage').isVisible(), false);
  assert.equal(await get('source-panel').evaluate(panel => panel.classList.contains('has-edits')), false);
  assert.deepEqual(errors, []);
});
