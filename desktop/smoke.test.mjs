import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { _electron as electron } from "playwright-core";
import manifest from "./package.json" with { type: "json" };

const name = manifest.productName;
const output = path.join(import.meta.dirname, "..", "dist", name + "-" + process.platform + "-" + process.arch);
const binary = process.platform === "darwin" ? path.join(name + ".app", "Contents", "MacOS", name)
  : process.platform === "win32" ? name + ".exe" : name;

test("the packaged viewer sweeps four curve models and forecasts a local CSV offline", async t => {
  const scratch = await mkdtemp(path.join(tmpdir(), "viewer-trial-"));
  let app;
  t.after(async () => {
    try {
      await app?.close();
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });
  app = await electron.launch({
    executablePath: process.env.VIEWER_EXECUTABLE || path.join(output, binary),
    args: ["--user-data-dir=" + path.join(scratch, "profile")],
    cwd: scratch
  });
  const page = await app.firstWindow();
  const errors = [];
  const remoteRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (/^https?:/.test(request.url())) remoteRequests.push(request.url());
  });
  await app.context().setOffline(true);
  await page.reload();
  assert.equal(await page.title(), name);
  await page.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
  await page.getByRole("button", { name: "Open worked example" }).click();
  await page.locator('#scores button[data-level="12"]').waitFor({ state: "attached" });
  await page.getByText("Error table and fit selection", { exact: true }).click();
  const rows = page.locator("#scores tr");
  assert.equal(await rows.count(), 13);
  assert.equal(await rows.nth(12).locator("td").last().innerText(), "Hidden");
  await page.getByRole("button", { name: "Reveal test results" }).click();
  assert.match(await page.locator("#message").innerText(), /56 training · 24 test/);
  assert.deepEqual(await rows.nth(7).locator("td").allTextContents(), ["7", "8", "0.05851", "0.1015"]);
  assert.deepEqual(await rows.nth(12).locator("td").allTextContents(), ["12", "13", "0.04095", "0.216"]);

  const nextWindow = app.waitForEvent("window");
  await page.getByRole("link", { name: "Worked example in Python" }).click();
  const worksheet = await nextWindow;
  await worksheet.getByRole("heading", { name: "Does the same polynomial win again?" }).waitFor();
  assert.equal(await worksheet.title(), "Does the same polynomial win again? · " + name);
  await worksheet.getByRole("link", { name: "Open " + name, exact: true }).waitFor();
  assert.equal(await worksheet.getByRole("link", { name: "Download the editable notebook" }).getAttribute("download"),
    "one-sample-many-samples.ipynb");
  await worksheet.close();
  assert.equal(await rows.nth(12).locator("td").last().innerText(), "0.216");

  await page.getByLabel("Degree", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Fit degree", exact: true }).click();
  const degree40 = rows.filter({ has: page.locator('button[data-level="40"]') });
  await degree40.waitFor();
  const cells = await degree40.locator("td").allTextContents();
  assert.equal(cells[1], "41");
  assert.ok(Number.isFinite(Number(cells[2])));

  await page.locator("#missing-panel > summary").click();
  assert.equal(await page.getByLabel("Missing pattern").inputValue(), "none");
  assert.equal(await page.getByLabel("Total percentage of measured readings to hide").inputValue(), "10");
  for (const [label, detail] of [
    ["three medium gaps", ""],
    ["10 small gaps", " · 8 separate gaps at this sample size and percentage."]
  ]) {
    await page.getByLabel("Missing pattern").selectOption({ label });
    assert.equal(await page.locator("#missing-summary").innerText(), label + " (10%)");
    assert.equal(await page.locator("#missing-count").innerText(), "80 measured · 8 missing (10%) · 72 available" + detail);
  }

  await page.getByRole("link", { name: "Time-series forecasting" }).click();
  assert.equal(await page.title(), "Time-series forecasting · " + name);
  await page.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
  await page.getByRole("button", { name: "Reveal test results" }).click();
  const forecasts = page.locator("#forecast-scores tr");
  const arma = forecasts.filter({ has: page.getByRole("button", { name: "ARMA(1,1)", exact: true }) });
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
  await page.getByRole("button", { name: "Reveal test results" }).click();
  const seasonal = forecasts.filter({ has: page.getByRole("button", { name: "Seasonal average" }) });
  assert.equal(await seasonal.locator("td").last().innerText(), "0");

  await page.getByRole("link", { name: "Curve fitting" }).click();
  assert.equal(await page.locator("#source-summary").innerText(), "Sine (5 components)");
  await page.getByLabel("Source family").selectOption("step");
  assert.equal(await page.locator("#source-summary").innerText(), "5-step function");
  await page.getByLabel("Source family").selectOption("polynomial");
  assert.equal(await page.locator("#source-summary").innerText(), "Degree-5 polynomial");
  await page.getByRole("button", { name: "Use this source" }).click();
  assert.equal(await page.getByLabel("Observations", { exact: true }).inputValue(), "100");
  await page.getByRole("button", { name: "Generate data", exact: true }).click();
  const pattern = page.getByLabel("Missing pattern");
  const counts = page.locator("#missing-count");
  assert.equal(await pattern.inputValue(), "center");
  assert.equal(await page.locator("#missing-summary").innerText(), "One large center gap (10%)");
  assert.equal(await counts.innerText(), "100 measured · 10 missing (10%) · 90 available");
  await pattern.selectOption("none");
  assert.equal(await counts.innerText(), "100 measured · 0 missing (0%) · 100 available");
  await page.locator("#measurement-panel > summary").click();
  await page.getByText("Use a specific seed", { exact: true }).click();
  await page.locator("#replay-form input[name=seed]").fill("23");
  await page.getByRole("button", { name: "Generate with this seed" }).click();
  assert.equal(await pattern.inputValue(), "center");
  assert.equal(await counts.innerText(), "100 measured · 10 missing (10%) · 90 available");
  await pattern.selectOption("ten");
  assert.equal(await counts.innerText(), "100 measured · 10 missing (10%) · 90 available");
  await page.getByRole("button", { name: "Continue to split" }).press("Enter");
  assert.equal(await pattern.isVisible(), false);
  assert.equal(await page.getByLabel("Split method").isVisible(), true);
  assert.equal(await page.locator("#split-panel > summary").evaluate(summary => summary === document.activeElement), true);
  assert.match(await page.locator("#region-share").innerText(), /27 of 90 available readings/);
  assert.equal(await page.locator("#model-panel").isVisible(), false);
  await page.getByRole("button", { name: "Apply split" }).click();
  const family = page.getByLabel("Model family");
  const families = [
    { name: "polynomial", label: "Degree", fits: 21, size: 21, smallLimit: 8 },
    { name: "spline", label: "Interior knots", fits: 22, size: 22, smallLimit: 7 },
    { name: "trigonometric", label: "Harmonics", fits: 21, size: 41, smallLimit: 4 },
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

  async function applyTestPercentage(value) {
    await page.locator("#split-panel > summary").click();
    await page.getByLabel("Test percentage of available readings").fill(value);
    await page.getByRole("button", { name: "Apply split" }).click();
  }
  await applyTestPercentage("90");
  assert.match(await page.locator("#message").innerText(), /9 training · 81 test/);
  for (const { name, label, smallLimit } of families) {
    await family.selectOption(name);
    assert.equal(await page.getByLabel(label, { exact: true }).inputValue(), String(smallLimit));
    assert.match(await page.locator("#complexity-limit").innerText(), /9 distinct training x values/);
  }
  await applyTestPercentage("30");
  assert.equal(await page.getByLabel("Maximum leaves", { exact: true }).inputValue(), "20");
  await family.selectOption("spline");
  const knots = page.getByLabel("Interior knots", { exact: true });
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
  assert.match(await measurementHeading.innerText(), /Gaussian \(σ = 0\.5\).*256 readings/);
  await measurementHeading.click();
  assert.equal(await page.getByLabel("Sensor noise").inputValue(), "gaussian");
  assert.equal(await page.getByLabel("Std. dev.").inputValue(), "0.5");
  await page.getByRole("button", { name: "Compute principal components" }).click();
  assert.match(await page.locator("#pca-status").innerText(), /4 of 4/);
  await page.getByRole("button", { name: "Reveal sources" }).click();
  assert.deepEqual(await page.locator("#correlations tbody tr").first().locator("td").allTextContents(), ["+0.590", "+0.698"]);
  const correlationTable = await page.locator("#correlations").innerText();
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
  assert.match(await editorHeading.innerText(), /3-step function/);
  await page.getByRole("button", { name: "Preview sensor 2", exact: true }).click();
  assert.equal(await page.locator("#sensor-title").innerText(), "Sensor 2 · E2");
  assert.equal(await page.locator("#correlations").innerText(), correlationTable);
  await systemHeading.click();
  const sourceCount = page.getByLabel("Sources", { exact: true });
  const sensorCount = page.getByLabel("Sensors", { exact: true });
  await sourceCount.selectOption("4");
  await sensorCount.selectOption("12");
  await page.getByRole("button", { name: "Inspect sensor 12" }).click();
  assert.equal(await systemHeading.innerText(), "4 sources · 12 sensors");
  assert.equal(await page.locator("#other-signals button:visible").count(), 15);
  await sourceCount.selectOption("1");
  assert.equal(await sensorCount.inputValue(), "3");
  await page.getByRole("button", { name: /^Edit source 1,/ }).click();
  await page.getByLabel("Source family").selectOption("burst");
  await page.getByLabel("Preview window").selectOption("three");
  await page.getByRole("button", { name: "Use this source" }).click();
  assert.match(await page.locator("#source-list").innerText(), /Diaphragm muscle/);
  assert.equal(await page.locator("#source-preview-panel").isVisible(), true);
  await measurementHeading.click();
  await page.getByLabel("Sensor noise").selectOption("none");
  await page.getByLabel("Distance weighting").selectOption("linear");
  await page.getByRole("button", { name: "Generate measurements" }).click();
  await page.getByRole("button", { name: "Compute principal components" }).click();
  assert.match(await page.locator("#component-plots h4").first().innerText(), /100%/);

  assert.deepEqual(errors, []);
  assert.deepEqual(remoteRequests, []);
});
