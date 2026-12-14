import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { _electron as electron, chromium } from "playwright-core";
import manifest from "./package.json" with { type: "json" };

const name = manifest.productName;
const output = path.join(import.meta.dirname, "..", "dist", name + "-" + process.platform + "-" + process.arch);
const binary = process.platform === "darwin" ? path.join(name + ".app", "Contents", "MacOS", name)
  : process.platform === "win32" ? name + ".exe" : name;

test("the offline viewer separates curve recovery from missing data, preserves drafts and forecasts a local CSV", async t => {
  const scratch = await mkdtemp(path.join(tmpdir(), "viewer-trial-"));
  let app, context, page;
  t.after(async () => {
    try {
      await app?.close();
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });
  if (process.env.VIEWER_CHROME) {
    app = await chromium.launch({ executablePath: process.env.VIEWER_CHROME });
    context = await app.newContext();
    page = await context.newPage();
    await page.goto(pathToFileURL(path.resolve(import.meta.dirname, "../index.html")).href);
  } else {
    app = await electron.launch({
      executablePath: process.env.VIEWER_EXECUTABLE || path.join(output, binary),
      args: ["--user-data-dir=" + path.join(scratch, "profile")],
      cwd: scratch
    });
    context = app.context();
    page = await app.firstWindow();
  }
  page.setDefaultTimeout(8000);
  const errors = [];
  const remoteRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (/^https?:/.test(request.url())) remoteRequests.push(request.url());
  });
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.title(), "Model selection · " + name);
  await page.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
  assert.deepEqual((await page.locator("nav a").allTextContents()).slice(0, 3), ["Model selection", "Gap filling", "Source separation"]);
  assert.equal(await page.locator("#selected-name").innerText(), "Measurements in this split");
  assert.equal(await page.locator("#message").innerText(), "Which model predicts new measurements best?");
  assert.equal(await page.locator("#model-panel").getAttribute("open"), "");
  assert.equal(await page.locator("#fit-sweep").innerText(), "Compare models 0–20");
  assert.equal(await page.locator("#missing-panel").isVisible(), false);
  assert.equal(await page.locator("#source-key").isVisible(), false);
  await page.locator("#source-heading").click();
  assert.equal(await page.locator("#source-stage").isVisible(), false);
  await page.locator("#measurement-panel > summary").click();
  await page.getByRole("button", {name: "Generate new data", exact: true}).click();
  assert.equal(await page.locator("#model-panel").getAttribute("open"), "");
  assert.equal(await page.locator("#training-count").innerText(), "70 training readings");
  assert.equal(await page.locator("#test-count").innerText(), "30 test readings");
  await page.reload();
  await page.getByRole("button", { name: "Load notebook experiment" }).click();
  await page.locator('#scores button[data-level="12"]').waitFor({ state: "attached" });
  await page.getByText("Error table and fit selection", { exact: true }).click();
  const rows = page.locator("#scores tr");
  assert.equal(await rows.count(), 13);
  assert.equal(await rows.nth(12).locator("td").last().innerText(), "Hidden");
  await page.getByRole("button", { name: "Reveal test" }).click();
  await page.getByRole("button", {name: "Hide test", exact: true}).click();
  assert.equal(await page.locator("#test-key").isVisible(), false);
  assert.equal(await page.locator("#test-score").innerText(), "Hidden");
  await page.getByRole("button", {name: "Reveal test", exact: true}).click();
  assert.equal(await page.locator("#test-key").isVisible(), true);
  assert.equal(await page.locator("#training-count").innerText(), "56 training readings");
  assert.equal(await page.locator("#test-count").innerText(), "24 test readings");
  assert.equal(await page.locator("#missing-panel").isVisible(), false);
  assert.equal(await page.locator("#source-key").isVisible(), false);
  assert.deepEqual((await rows.nth(7).locator("td").allTextContents()).map(s => s.split(" #")[0]), ["7", "8", "0.05851", "0.1015"]);
  assert.deepEqual((await rows.nth(12).locator("td").allTextContents()).map(s => s.split(" #")[0]), ["12", "13", "0.04095", "0.216"]);

  const nextWindow = process.env.VIEWER_CHROME ? context.waitForEvent("page") : app.waitForEvent("window");
  await page.getByRole("link", { name: "Worked example in Python" }).click();
  const worksheet = await nextWindow;
  await worksheet.getByRole("heading", { name: "Does the same polynomial win again?" }).waitFor();
  assert.equal(await worksheet.title(), "Does the same polynomial win again? · " + name);
  await worksheet.getByRole("link", { name: "Open " + name, exact: true }).waitFor();
  assert.equal(await worksheet.getByRole("link", { name: "Download the editable notebook" }).getAttribute("download"),
    "one-sample-many-samples.ipynb");
  await worksheet.close();
  assert.equal((await rows.nth(12).locator("td").last().innerText()).split(" #")[0], "0.216");

  assert.equal(await rows.locator(".score-rank.test").count(), 5);
  assert.equal(await rows.locator(".score-rank.source").count(), 0);
  await page.getByRole("button", { name: "Reveal source", exact: true }).click();
  assert.equal(await rows.locator(".score-rank.source").count(), 5);
  assert.equal(await page.locator("#truth-count").innerText(), "600 positions across the whole curve");
  await rows.nth(7).locator("td").nth(2).click();
  assert.match(await page.locator("#selected-name").innerText(), /degree 7 · 8 coefficients/);
  const score = await page.locator("#truth-score").innerText();
  await page.getByLabel("Y-axis zoom").selectOption("50");
  assert.match(await page.locator("#zoom-note").innerText(), /scores (above|below) the view/);
  await page.getByLabel("Log MSE").uncheck();
  assert.equal(await page.locator("#truth-score").innerText(), score);
  await page.getByRole("button", { name: "Hide source", exact: true }).click();
  await page.getByLabel("Maximum degree", { exact: true }).fill("40");
  await page.locator("#model-panel").getByRole("button", { name: "Apply changes", exact: true }).click();
  const degree40 = rows.filter({ has: page.locator('button[data-level="40"]') });
  await degree40.waitFor();
  const cells = await degree40.locator("td").allTextContents();
  assert.equal(cells[1], "41");
  assert.ok(Number.isFinite(Number(cells[2])));

  await page.getByRole("link", { name: "Gap filling", exact: true }).click();
  assert.equal(await page.title(), "Gap filling · " + name);
  assert.match(await page.locator("#message").innerText(), /reconstruct the signal in the gaps/);
  await page.getByRole("button", { name: "Load notebook experiment" }).click();
  await page.locator('#scores button[data-level="12"]').waitFor({ state: "attached" });
  await page.locator("#missing-panel > summary").click();
  assert.equal(await page.getByLabel("Missing pattern").inputValue(), "none");
  assert.equal(await page.getByLabel("Total percentage of measured readings to hide", { exact: true }).inputValue(), "10");
  for (const [label, detail] of [
    ["Three medium gaps", ""],
    ["10 small gaps", " · 8 separate gaps at this sample size and percentage."]
  ]) {
    await page.getByLabel("Missing pattern").selectOption({ label });
    await page.locator("#missing-panel").getByRole("button", {name: "Apply changes"}).click();
    await page.locator("#missing-panel > summary").click();
    assert.equal(await page.locator("#missing-summary").innerText(), label + " (10%)");
    assert.equal(await page.locator("#missing-count").innerText(), "80 measured · 8 missing (10%) · 72 available" + detail);
  }

  await page.getByRole("link", { name: "Time-series forecasting" }).click();
  assert.equal(await page.title(), "Time-series forecasting · " + name);
  await page.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
  await page.getByLabel("Data source").selectOption("synthetic");
  await page.getByRole("button", { name: "Reveal test" }).click();
  assert.equal(await page.locator("#forecast-test-key").isVisible(), true);
  await page.getByRole("button", {name: "Hide test", exact: true}).click();
  assert.equal(await page.locator("#forecast-test-key").isVisible(), false);
  assert.equal(await page.locator("#forecast-scores tr").first().locator("td").last().getAttribute("aria-label"), "Test score hidden");
  await page.getByRole("button", {name: "Reveal test", exact: true}).click();
  const forecasts = page.locator("#forecast-scores tr");
  const arma = forecasts.filter({ has: page.getByRole("button", { name: "ARMA(1,1)", exact: true }) });
  assert.equal(await arma.locator("td").last().innerText(), "5.298");

  await page.getByLabel("Training steps").fill("80");
  assert.equal(await page.locator("#forecast-settings.has-edits").count(), 1);
  await page.getByRole("button", {name: "Discard changes"}).click();
  assert.equal(await page.getByLabel("Training steps").inputValue(), "100");
  assert.equal(await arma.locator("td").last().innerText(), "5.298");

  const csv = path.join(scratch, "weekly.csv");
  const readings = Array.from({ length: 35 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
    return date + "," + (i % 7);
  });
  await writeFile(csv, ["date,value", ...readings].join("\n"));
  await page.getByLabel("Data source").selectOption("csv");
  await page.getByLabel("Series CSV").setInputFiles(csv);
  await page.getByRole("button", { name: "Fit and forecast" }).click();
  assert.match(await page.locator("#forecast-status").innerText(), /28 training steps · 7 test steps/);
  await page.getByRole("button", { name: "Reveal test" }).click();
  const seasonal = forecasts.filter({ has: page.getByRole("button", { name: "Seasonal average" }) });
  assert.equal(await seasonal.locator("td").last().innerText(), "0");

  await page.getByRole("link", { name: "Gap filling", exact: true }).click();
  assert.equal(await page.locator("#source-summary").innerText(), "Sine (5 components)");
  await page.locator("#source-heading").click();
  await page.getByLabel("Source family").selectOption("step");
  assert.equal(await page.locator("#preview-name").innerText(), "5-step function");
  await page.getByLabel("Source family").selectOption("polynomial");
  assert.equal(await page.locator("#preview-name").innerText(), "Degree-5 polynomial");
  await page.locator("#source-panel").getByRole("button", { name: "Apply changes", exact: true }).click();
  await page.locator("#measurement-panel > summary").click();
  assert.equal(await page.getByLabel("Observations", { exact: true }).inputValue(), "100");
  await page.getByRole("button", { name: "Generate new data", exact: true }).click();
  await page.locator("#missing-panel > summary").click();
  const pattern = page.getByLabel("Missing pattern");
  const counts = page.locator("#missing-count");
  assert.equal(await pattern.inputValue(), "center");
  assert.equal(await page.locator("#missing-summary").innerText(), "One large center gap (10%)");
  assert.equal(await counts.innerText(), "100 measured · 10 missing (10%) · 90 available");
  await pattern.selectOption("none");
  assert.equal(await counts.innerText(), "100 measured · 10 missing (10%) · 90 available");
  await page.locator("#missing-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator("#missing-panel > summary").click();
  assert.equal(await counts.innerText(), "100 measured · 0 missing (0%) · 100 available");
  await page.locator("#measurement-panel > summary").click();
  await page.locator("#experiment input[name=seed]").fill("23");
  await page.locator("#measurement-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator("#missing-panel > summary").click();
  assert.equal(await pattern.inputValue(), "none");
  assert.equal(await counts.innerText(), "100 measured · 0 missing (0%) · 100 available");
  await pattern.selectOption("ten");
  await page.locator("#missing-panel").getByRole("button", { name: "Apply changes" }).press("Enter");
  assert.equal(await pattern.isVisible(), false);
  assert.equal(await page.locator("#model-panel").getAttribute("open"), "");
  assert.equal(await page.locator("#fit-sweep").evaluate(button => button === document.activeElement), true);
  assert.match(await page.locator("#region-share").textContent(), /27 of 90 available readings/);
  const family = page.getByLabel("Model family");
  const families = [
    { name: "polynomial", label: "Maximum degree", fits: 21, size: 21, smallLimit: 8 },
    { name: "spline", label: "Maximum interior knots", fits: 22, size: 22, smallLimit: 7 },
    { name: "trigonometric", label: "Maximum harmonics", fits: 21, size: 41, smallLimit: 4 },
    { name: "tree", label: "Maximum leaves", fits: 20, size: 20, smallLimit: 9 }
  ];
  for (const { name, label, fits, size } of families) {
    await family.selectOption(name);
    assert.equal(await page.getByLabel(label, { exact: true }).inputValue(), "20");
    await page.locator("#fit-sweep").click();
    const last = rows.filter({ has: page.locator('button[data-level="20"]') });
    await last.waitFor({ state: "attached" });
    await page.locator("#stop").waitFor({ state: "hidden" });
    assert.equal(await rows.count(), fits);
    assert.equal(await last.locator("td").nth(1).textContent(), String(size));
  }

  // Mask drafts must leave the revealed source, selected fit and seed intact.
  await page.getByRole("button", {name: "Reveal source", exact: true}).click();
  assert.equal(await page.locator("#truth-heading").innerText(), "Source MSE in gaps");
  assert.equal(await page.locator("#truth-count").innerText(), "600 positions in gaps");
  const savedScore = await page.locator("#truth-score").innerText();
  const seedLabel = await page.locator("#seed-display").textContent();
  const maskPanel = page.locator("#missing-panel");
  await maskPanel.locator("summary").click();
  await page.locator("#missing-percentage").fill("25");
  await maskPanel.locator("summary").click();
  assert.equal(await maskPanel.evaluate(p => p.classList.contains("has-edits")), true);
  assert.equal(await maskPanel.locator(".edit-actions").isVisible(), false);
  assert.equal(await page.locator("#truth-score").innerText(), savedScore);
  await maskPanel.locator("summary").click();
  await maskPanel.getByRole("button", {name: "Discard changes"}).click();
  assert.equal(await page.locator("#missing-percentage").inputValue(), "10");
  assert.equal(await page.locator("#seed-display").textContent(), seedLabel);

  await page.locator("#model-panel > summary").click();
  await family.selectOption("interpolation");
  await page.getByLabel("Smoothing", {exact: true}).selectOption("box");
  await page.getByLabel("Maximum box width (x units)", { exact: true }).fill("0.4");
  await page.locator("#model-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator('#scores tr[data-level="0.4"]').waitFor({state: "attached"});
  assert.equal(await rows.count(), 11);
  const smoothFirst = await page.locator("#truth-score").innerText();
  await page.getByLabel("Order", {exact: true}).selectOption("after");
  await page.locator("#model-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator('#scores tr[data-level="0.4"]').waitFor({state: "attached"});
  assert.notEqual(await page.locator("#truth-score").innerText(), smoothFirst);
  await page.getByLabel("Smoothing", {exact: true}).selectOption("gaussian");
  await page.locator("#model-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator('#scores tr[data-level="0.4"]').waitFor({state: "attached"});
  assert.match(await page.locator("#selected-name").innerText(), /Gaussian σ/);
  await page.getByLabel("Smoothing", {exact: true}).selectOption("none");
  await page.locator("#model-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.locator("#stop").waitFor({state: "hidden"});
  assert.equal(await rows.count(), 1);
  assert.equal(await page.locator("#training-score").innerText(), "0");
  assert.equal(await page.getByRole("button", {name: "Interpolate training readings"}).isVisible(), true);

  async function applyTestPercentage(value) {
    await page.locator("#split-panel > summary").click();
    await page.getByLabel("Test percentage of available readings", { exact: true }).fill(value);
    await page.locator("#split-panel").getByRole("button", { name: "Apply changes" }).click();
  }
  await applyTestPercentage("90");
  assert.equal(await page.locator("#training-count").innerText(), "9 training readings");
  assert.equal(await page.locator("#test-count").innerText(), "81 test readings");
  for (const { name, label, smallLimit } of families) {
    await family.selectOption(name);
    assert.equal(await page.getByLabel(label, { exact: true }).inputValue(), String(smallLimit));
    assert.match(await page.locator("#complexity-limit").innerText(), /9 distinct training x values/);
  }
  await applyTestPercentage("30");
  assert.equal(await page.getByLabel("Maximum leaves", { exact: true }).inputValue(), "20");
  await family.selectOption("spline");
  const knots = page.getByLabel("Maximum interior knots", { exact: true });
  await knots.fill("24");
  await applyTestPercentage("90");
  assert.equal(await knots.inputValue(), "7");
  await applyTestPercentage("30");
  assert.equal(await knots.inputValue(), "24");
  await page.getByRole("link", { name: "Source separation" }).click();
  const systemHeading = page.locator("#system-panel > summary");
  const editorHeading = page.locator("#edit-panel > summary");
  const measurementHeading = page.locator("#measurement-panel > summary");
  assert.equal(await systemHeading.innerText(), "2 sources · 4 sensors");
  assert.match(await measurementHeading.innerText(), /Gaussian \(σ = 0\.01\).*256 readings.*Linear falloff/);
  await measurementHeading.click();
  assert.equal(await page.getByLabel("Sensor noise").inputValue(), "gaussian");
  const deviation = page.getByLabel("Std. dev.", { exact: true });
  assert.equal(await deviation.inputValue(), "0.01");
  assert.equal(await page.locator("#sensor-settings [name=weighting]").inputValue(), "linear");
  for (const [start, up, down] of [["1.2", "1.3", "1.1"], ["1.21", "1.3", "1.2"]]) {
    for (const [key, verb, expected] of [["ArrowUp", "Increase", up], ["ArrowDown", "Decrease", down]]) {
      await deviation.fill(start);
      await deviation.press(key);
      assert.equal(await deviation.inputValue(), expected);
      await deviation.fill(start);
      await page.getByRole("button", {name: verb + " Noise scale", exact: true}).click();
      assert.equal(await deviation.inputValue(), expected);
    }
  }
  await deviation.fill("1.21");
  assert.equal(await deviation.evaluate(input => input.checkValidity()), true);
  await page.locator("#measurement-panel").getByRole("button", {name: "Discard changes"}).click();

  const showMixture = page.getByRole("checkbox", { name: "Show clean mixture" });
  const cleanKey = page.locator("#clean-mixture-key");
  const checkSensorPlot = expected => page.waitForFunction(showClean => {
    const canvas = document.getElementById("sensor-plot");
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    let readings = false, clean = false;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 20 && data[i + 1] === 108 && data[i + 2] === 123) clean = true;
      if (data[i] > 150 && data[i + 1] < 115 && data[i + 2] < 85) readings = true;
    }
    return readings && clean === showClean;
  }, expected);
  assert.equal(await showMixture.isChecked(), false);
  assert.equal(await cleanKey.isVisible(), false);
  await checkSensorPlot(false);
  await showMixture.check();
  await checkSensorPlot(true);
  assert.equal(await cleanKey.isVisible(), true);
  await showMixture.uncheck();
  await checkSensorPlot(false);
  await showMixture.check();
  await page.getByRole("button", { name: "Inspect sensor 2", exact: true }).click();
  assert.equal(await showMixture.isChecked(), false);
  await page.getByRole("button", { name: "Inspect sensor 1", exact: true }).click();
  assert.equal(await showMixture.isChecked(), true);
  await page.getByRole("button", { name: "Compute principal components" }).click();
  assert.match(await page.locator("#pca-status").innerText(), /4 of 4/);
  await page.getByRole("button", { name: "Reveal sources" }).click();
  assert.deepEqual(await page.locator("#correlations tbody tr").first().locator("td").allTextContents(), ["+0.424", "+0.901"]);
  assert.deepEqual(await page.locator("#correlations tbody tr").nth(1).locator("td").allTextContents(), ["+0.905", "-0.434"]);
  const correlationTable = await page.locator("#correlations").innerText();
  const correlationCells = page.locator("#correlations tbody tr").first().locator("td");
  const cellColor = cell => cell.evaluate(td => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = getComputedStyle(td).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
  });
  const blue = await cellColor(correlationCells.first());
  const strongerBlue = await cellColor(correlationCells.nth(1));
  assert.ok(blue[2] > blue[0] && strongerBlue[0] < blue[0]);
  const flipPC1 = page.getByRole("button", {name: "Flip PC1 sign"});
  await flipPC1.click();
  const orange = await cellColor(correlationCells.first());
  assert.ok(orange[0] > orange[2]);
  assert.deepEqual(await correlationCells.allTextContents(), ["-0.424", "-0.901"]);
  await flipPC1.click();
  await page.locator("#order-0").selectOption("1");
  assert.deepEqual(await cellColor(correlationCells.first()), strongerBlue);
  await page.locator("#order-0").selectOption("0");
  await showMixture.uncheck();
  await showMixture.check();
  assert.equal(await page.locator("#correlations").innerText(), correlationTable);
  await measurementHeading.click();
  await systemHeading.click();
  assert.equal(await page.locator("#sensor-ring").isVisible(), false);
  await page.getByRole("button", { name: "Preview source 2, 5-step function", exact: true }).click();
  assert.equal(await page.locator("#preview-title").innerText(), "Source S2");
  assert.equal(await page.locator("#sensor-preview-panel").isVisible(), false);
  assert.match(await editorHeading.innerText(), /5-step function/);
  await editorHeading.click();
  await page.getByLabel("Number of jumps", { exact: true }).fill("3");
  await editorHeading.click();
  assert.equal(await page.locator("#source-plot").isVisible(), true);
  assert.match(await editorHeading.innerText(), /5-step function/);
  assert.equal(await page.locator("#edit-panel.has-edits").count(), 1);
  await page.getByRole("button", { name: "Preview sensor 2", exact: true }).click();
  assert.equal(await page.locator("#sensor-title").innerText(), "Sensor 2 · E2");
  assert.equal(await page.locator("#correlations").innerText(), correlationTable);
  await systemHeading.click();
  const sourceCount = page.getByLabel("Sources", { exact: true });
  const sensorCount = page.getByLabel("Sensors", { exact: true });
  await sourceCount.selectOption("4");
  await sensorCount.selectOption("12");
  assert.equal(await page.getByRole("button", { name: "Inspect sensor 12", exact: true }).count(), 0);
  await systemHeading.click();
  assert.equal(await page.locator("#system-panel .edit-actions").isVisible(), false);
  await systemHeading.click();
  await page.locator("#system-panel").getByRole("button", {name: "Discard changes"}).click();
  assert.equal(await sensorCount.inputValue(), "4");
  assert.equal(await page.locator("#correlations").innerText(), correlationTable);
  await sourceCount.selectOption("4");
  await sensorCount.selectOption("12");
  await page.locator("#system-panel").getByRole("button", {name: "Apply changes"}).click();
  await page.getByRole("button", { name: "Inspect sensor 1", exact: true }).click();
  assert.equal(await showMixture.isChecked(), false);
  await checkSensorPlot(false);
  await page.getByRole("button", { name: "Inspect sensor 12", exact: true }).click();
  assert.equal(await systemHeading.innerText(), "4 sources · 12 sensors");
  assert.equal(await page.locator("#other-signals button:visible").count(), 15);
  await sourceCount.selectOption("1");
  assert.equal(await sensorCount.inputValue(), "3");
  await page.locator("#system-panel").getByRole("button", {name: "Apply changes"}).click();
  const editFirstSource = page.getByRole("button", { name: /^Edit source 1,/ });
  await editFirstSource.click();
  await page.getByRole("button", { name: "Generate new source", exact: true }).click();
  assert.equal(await page.locator("#edit-panel").getAttribute("open"), null);
  await editFirstSource.click();
  await page.getByLabel("Source family").selectOption("burst");
  const counter = page.getByRole("spinbutton", { name: "Event counter", exact: true });
  const fullRecording = page.getByRole("checkbox", { name: "Preview full 10-second recording" });
  assert.equal(await counter.inputValue(), "1");
  const editChoices = await page.locator("#source-editor :is(input, select):visible").evaluateAll(fields => fields.map(f => f.name));
  assert.deepEqual(editChoices.slice(0, 3), ["eventCount", "fullRecording", "sourceType"]);
  assert.equal(editChoices.at(-1), "drawSeed");
  await counter.fill("30");
  assert.match(await page.locator("#event-window-note").innerText(), /30 complete events/);
  await fullRecording.check();
  assert.equal(await counter.isDisabled(), true);
  assert.match(await page.locator("#event-window-note").innerText(), /Full ten-second/);
  await fullRecording.uncheck();
  assert.equal(await counter.inputValue(), "30");
  await counter.fill("31");
  assert.match(await page.locator("#event-window-note").innerText(), /1 to 30/);
  assert.equal(await page.locator("#source-plot").isVisible(), false);
  await counter.fill("30");
  assert.equal(await page.locator("#source-plot").isVisible(), true);
  await page.locator("#edit-panel").getByRole("button", { name: "Apply changes" }).click();
  assert.match(await page.locator("#source-list").innerText(), /Diaphragm muscle/);
  assert.equal(await page.locator("#source-preview-panel").isVisible(), true);
  await measurementHeading.click();
  await page.getByLabel("Sensor noise").selectOption("none");
  await page.getByLabel("Distance weighting").selectOption("linear");
  await page.locator("#measurement-panel").getByRole("button", { name: "Apply changes" }).click();
  await page.getByRole("button", { name: "Compute principal components" }).click();
  assert.match(await page.locator("#component-plots h4").first().innerText(), /100%/);
  await page.getByRole("button", {name: "Reveal sources"}).click();
  const undefinedCell = page.locator("#correlations tbody tr").nth(1).locator("td");
  assert.equal(await undefinedCell.innerText(), "—");
  const gray = await cellColor(undefinedCell);
  assert.ok(Math.max(...gray) - Math.min(...gray) < 12 && Math.max(...gray) < 255);
  const eventCorrelations = await page.locator("#correlations").innerText();
  await editFirstSource.click();
  await counter.fill("7");
  assert.match(await page.locator("#event-window-note").innerText(), /7 complete events/);
  assert.equal(await page.locator("#edit-panel.has-edits").count(), 0);
  assert.equal(await page.locator("#correlations").innerText(), eventCorrelations);

  const sensors = page.locator("#measurement-panel");
  await sensors.getByRole("button", {name: "Generate new data", exact: true}).waitFor();
  await page.locator("#sensor-settings input[name=seed]").fill("0");
  await sensors.getByRole("button", {name: "Apply changes"}).click();
  await sensors.getByRole("button", {name: "Generate data (fixed seed)", exact: true}).click();
  assert.match(await page.locator("#measurement-status").innerText(), /Seed 0 /);
  await editFirstSource.click();
  await page.locator("#source-editor input[name=drawSeed]").fill("0");
  await page.locator("#edit-panel").getByRole("button", {name: "Apply changes"}).click();
  await editFirstSource.click();
  assert.equal(await page.locator("[name=eventSeed]").inputValue(), "0");
  await page.getByRole("button", {name: "Generate source (fixed seed)", exact: true}).click();
  assert.deepEqual(errors, []);
  assert.deepEqual(remoteRequests, []);
});
