const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const test = require('node:test');
const {chromium} = require('../desktop/node_modules/playwright-core');

// Point VIEWER_ROOT at the extracted classroom folder to exercise the shipped files.
const root = process.env.VIEWER_ROOT || path.resolve(__dirname, '..');
const local = file => pathToFileURL(path.resolve(root, file)).href;

test('compare fresh fits offline and return to the original experiment and draft', async t => {
  const browser = await chromium.launch({executablePath:process.env.VIEWER_CHROME});
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true, viewport:{width:1280, height:720}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  const get = id => page.locator('#' + id);
  const dialog = get('bias-variance');
  const panels = ['a', 'b'];
  const chart = panel => get('bv-chart-' + panel);
  const read = async id => Number((await get('bv-' + id).innerText()).replace('−', '-'));
  const frames = () => dialog.locator('.bv-frame').evaluateAll(nodes => nodes.map(node => {
    const {x, y, width, height} = node.getBoundingClientRect();
    return {x, y, width, height};
  }));
  const studentState = () => page.evaluate(() => ({
    acceptedSource, readings:measurement.observations, seed:measurement.seed, test:activeSplit.test,
    selectedLevel, selectedFit:results.find(row => row.level === selectedLevel),
    revealed, sourceRevealed, compressed, open:byId('measurement-panel').open,
    draft:experiment.elements.scale.value, dirty:byId('measurement-panel').classList.contains('has-edits'),
  }));
  async function curves(count) {
    await page.waitForFunction(n => ['a','b'].every(panel =>
      document.querySelectorAll('#bv-chart-' + panel + ' .bv-fit').length === n), count);
    // Hash the rendered paths so a regression reports the affected draw without dumping 401 points.
    return Promise.all(panels.map(async panel => {
      const paths = await chart(panel).locator('.bv-fit').evaluateAll(nodes => nodes.map(p => p.getAttribute('d')));
      return paths.map(d => createHash('sha256').update(d).digest('hex'));
    }));
  }
  async function overlays(mean, source) {
    for (const [name, shown] of [['mean', mean], ['source', source]]) {
      assert.equal(await get('bv-' + name).getAttribute('aria-pressed'), String(shown));
      for (const panel of panels) {
        assert.equal(await chart(panel).locator('.bv-' + name).first().isVisible(), shown);
      }
    }
  }
  async function degree(panel, value) {
    const first = chart(panel).locator('.bv-fit').first();
    const before = await first.getAttribute('d');
    await get('bv-degree-' + panel).selectOption(String(value));
    await page.waitForFunction(([panel, old]) => {
      const path = document.querySelector('#bv-chart-' + panel + ' .bv-fit');
      return path && path.getAttribute('d') !== old;
    }, [panel, before]);
  }

  await page.goto(local('index.html'));
  await get('fit-sweep').click();
  await page.waitForFunction(() => selectedLevel === 20 && !worker && !fitJob);
  await get('reveal').click();
  await get('compress-outliers').click();
  await get('measurement-panel').locator('summary').click();
  await page.locator('#experiment [name="scale"]').fill('0.73');
  const before = await studentState();
  assert.ok(before.dirty && before.open && before.revealed && !before.sourceRevealed && before.compressed);
  await get('open-bias-variance').click();
  await dialog.waitFor();
  assert.equal(await get('bv-degree-a').inputValue(), '3');
  assert.equal(await get('bv-degree-b').inputValue(), '12');
  assert.equal(await get('bv-count-1').getAttribute('aria-pressed'), 'true');
  const one = await curves(1);
  const axes = await frames();
  assert.equal(axes[0].x, axes[1].x);
  assert.equal(axes[0].width, axes[1].width);
  assert.equal(axes[0].height, axes[1].height);
  assert.ok(axes[1].y + axes[1].height < 720, 'Both plots fit on a laptop screen');
  await overlays(false, false);
  await get('bv-count-10').click();
  const ten = await curves(10);
  await get('bv-count-50').click();
  const fifty = await curves(50);
  for (const i of [0, 1]) {
    assert.deepEqual(fifty[i].slice(0, 10), ten[i]);
    assert.deepEqual(ten[i].slice(0, 1), one[i]);
    assert.equal(new Set(fifty[i]).size, 50);
  }
  assert.match(await get('bv-clipped-a').textContent(), /\b0\b/);
  assert.match(await get('bv-clipped-b').textContent(), /\b24\b/);
  assert.equal(await chart('a').locator('.bv-crossing').count(), 0);
  assert.equal(await chart('b').locator('.bv-crossing').count(), 35);
  await get('bv-source').click();
  await overlays(false, true);
  assert.deepEqual(await frames(), axes);
  assert.deepEqual(await curves(50), fifty);
  await get('bv-mean').click();
  await overlays(true, true);
  assert.deepEqual(await frames(), axes);
  assert.deepEqual(await curves(50), fifty);

  // The prediction at x = 1 is 1.7673. Truncating each fit first would give 0.9757.
  const tip = await chart('b').evaluate(svg => {
    const frame = svg.querySelector('.bv-frame').getBoundingClientRect();
    const mean = svg.querySelector('.bv-mean');
    const p = mean.getPointAtLength(mean.getTotalLength()).matrixTransform(mean.getScreenCTM());
    return {x:2 * (p.x - frame.left) / frame.width - 1, y:2.5 - 5 * (p.y - frame.top) / frame.height};
  });
  assert.ok(Math.abs(tip.x - 1) < 0.001 && Math.abs(tip.y - 1.7673) < 0.005, JSON.stringify(tip));
  await get('bv-trough').click();
  assert.deepEqual(await Promise.all(['source-value', 'mean-a', 'mean-b'].map(read)), [-0.918, -0.109, -0.818]);
  assert.deepEqual(await Promise.all(['bias-a','bias-b'].map(read)), [0.809, 0.100]);
  await get('bv-edge').click();
  assert.deepEqual(await Promise.all(['sd-a', 'sd-b'].map(read)), [0.220, 1.019]);
  await get('bv-position').press('End');
  assert.equal(await read('mean-b'), 1.767);
  assert.equal(await read('sd-b'), 5.049);
  await get('bv-source').click();
  await overlays(true, false);
  assert.equal(await get('bv-bias-a').isVisible(), false);
  assert.equal(await get('bv-source-row').isVisible(), false);
  await get('bv-clear').click();
  assert.equal(await get('bv-readout').isVisible(), false);
  const {x, y, width, height} = axes[1];
  await page.mouse.click(x + width * 0.375, y + height / 2);
  assert.equal(await read('x'), -0.25);
  assert.equal(await dialog.locator('.bv-marker').count(), 2);
  assert.deepEqual(await curves(50), fifty);
  await get('bv-mean').click();
  await overlays(false, false);
  assert.equal(await get('bv-mean-b').innerText(), 'Hidden');
  await get('bv-trough').click();
  assert.equal(await get('bv-readout').isVisible(), false);

  // Equal degrees must give identical paths for all 50 draws on both panels.
  await degree('a', 12);
  assert.deepEqual(await curves(50), [fifty[1], fifty[1]]);
  await degree('a', 3);
  await degree('b', 3);
  assert.deepEqual(await curves(50), [fifty[0], fifty[0]]);
  await degree('b', 12);
  await get('bv-count-1').click();
  assert.deepEqual(await curves(1), one);
  await get('bv-back').click();
  await dialog.waitFor({state:'hidden'});
  await page.waitForURL(local('index.html'));
  assert.deepEqual(await studentState(), before);

  await page.setViewportSize({width:390, height:844});
  await get('open-bias-variance').click();
  await dialog.waitFor();
  await get('bv-count-50').click();
  await curves(50);
  await get('bv-mean').click();
  await get('bv-source').click();
  await get('bv-edge').click();
  assert.deepEqual(await Promise.all(['sd-a', 'sd-b'].map(read)), [0.220, 1.019]);
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.waitForURL(local('index.html'));
  assert.deepEqual(await studentState(), before);
  await get('open-bias-variance').click();
  await dialog.waitFor();
  await page.goBack();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await studentState(), before);
  await page.goto(local('missing-data.html'));
  assert.equal(await get('open-bias-variance').count(), 0);
  await page.goto(local('index.html') + '#bias-variance');
  await dialog.waitFor();
  await curves(1);
  await get('bv-back').click();
  await page.waitForURL(local('index.html'));
  assert.deepEqual(errors, []);
});
