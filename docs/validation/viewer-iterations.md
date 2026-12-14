# Browser trial log

Record the revision, settings, expected behavior, observed result and limits of a browser trial here. The [reference experiment](reference-experiment.md) contains the independent numerical fixtures.

## Forecast an hour, a day and a week

On 14 December 2026, Codex ran both exercises in Chrome 158.0.8127.108 on macOS from a clean Git export of `6f658be9aa1ace29a3e66830e63fdb8fcbb039de` and the extracted classroom ZIP with networking disabled. These are automated browser checks. A student pilot is still open.

All 66 Node tests, the exact Python experiment, five browser tests and the worked, five-fold and exported notebook checks passed. All 37 entries of the classroom ZIP matched the tested revision byte for byte. Its SHA-256 was `684fe293e958c3fdc88caa4c879e8ba8827ca19d76d37264918a6b87e8692ff7`.

The [forecast walkthrough](../../tests/forecast-lesson.browser.cjs) checks the selected model, hidden answers, fixed axes on reveal, the original choice after switching models, and all eight Monday cutoffs. The graph and table fit the page width at 1280 and 390 pixels.

The simulated campus uses seed 23, a weekday and hour profile, and correlated deviations with AR coefficient 0.9 and Gaussian innovations of standard deviation 5 kW. At each cutoff, all eight models train on the preceding 672 readings. Each predicts the next 168 hourly readings without updating. Test columns score the first 1, 24 and 168 predictions.

Open [Time-series forecasting](../../forecast.html), choose **Weekly average** and **Reveal test**. For the simulated campus, the minimum RMSE in kW changes with the number of hours scored and the week being forecast.

| Forecast starts | First hour | First 24 hours | Full 168 hours |
| --- | --- | --- | --- |
| Week 5 | ARMA(1,1) · 2.139 | Weekly average · 9.108 | Weekly average · 11.81 |
| Week 6 | Last observation · 1.558 | Daily average · 12.36 | Weekly average · 15.12 |

![Campus power forecasts and the actual readings in week 5](campus-forecast.png)

**Next week** moves the cutoff by 168 hours, hides the answers and keeps the selected model. A first-hour win rests on one observation. Each day or week score covers the whole interval from the cutoff. [Numerical tests](../../tests/forecast-lesson.test.cjs) check that changing held-out values cannot change forecasts and that the previously failing ARMA seed `2463401483` yields finite results. The original seed 23 ARMA example still gives a 15-step test MSE of 5.298. A separate local hourly CSV check reproduced all four course reference scores. The ZIP contains no course CSV.

## Compare bias and variance on fresh samples

The [same release checks](#forecast-an-hour-a-day-and-a-week) covered [Model selection](../../index.html#bias-variance) from the clean export and offline ZIP. The earlier preview also ran on a local HTTP server. Both panels fit at 1280 × 720. The controls and plots also worked at a 390-pixel viewport width.

From [Model selection](../../index.html), open **Bias and variance**. Choose **50 fits**, **Show mean fit** and **Reveal source**. Each draw uses the two-wave notebook source, 80 new readings, Gaussian σ = 0.2 and a random 30% holdout. Seeds 1000–1049 give 50 training sets of 56 readings. Each pair uses the same training set. The 24 held-out readings, masking and outlier filtering play no part in these fits.

| What to inspect | Degree 3 | Degree 12 |
| --- | ---: | ---: |
| Mean at x = −0.25, where the source is −0.918 | −0.109 | −0.818 |
| Estimated bias at x = −0.25 | 0.809 | 0.100 |
| Standard deviation of predictions at x = 0.95 | 0.220 | 1.019 |
| Fits outside y = [−2.5, 2.5] | 0 | 24 |

![Fifty fits per degree with the mean in purple and the clean signal in dashed grey. The degree-3 mean misses the trough. Degree-12 predictions spread out near the edges.](bias-and-variance.png)

At x = 1, degree 12 has a mean of 1.767 including the predictions outside the frame. Its 24 clipped paths cross the frame 35 times. The independent Python calculation for Lesson 9 agreed with all 40,100 browser-engine predictions to within 10⁻¹⁰. The spread uses divisor 50 and describes variation across samples at one x.

The browser check compared the displayed paths through 1 → 10 → 50 → 1 fits, changed both degrees, verified fixed axes and tested both reveal orders. Returning with **Back to experiment**, Escape or browser Back preserved the earlier fit, test reveal, compression and an unapplied measurement edit. [Student instructions](../../README.md#bias-and-variance) · [Numerical tests](../../tests/bias-variance.test.cjs) · [Chrome walkthrough](../../tests/bias-variance.browser.cjs)

## Reveal test readings and the source on the same axes

On 3 December 2026, Codex ran an automated walkthrough in Chrome 158.0.8127.89 on macOS, with a 1280 × 720 viewport and networking disabled. The classroom ZIP opened from its extracted `index.html` and `missing-data.html`. All 32 files matched app source `33caf966ae74bde4aca36a29ab9fa1a51895b7c2`. The ZIP’s SHA-256 was `82c7472fdb115f6edd7cba25788599bdb7a85644b55e2d4d5558f88e1289331c`.

1. On **Model selection**, import the [shared Cauchy example](../../classroom/cauchy-curve.json) and choose **Show outliers**. Its five-component sine source has 100 readings with Cauchy scale 0.4 and seed 23. The random split assigns 70 to training and 30 to test. The degree-7 polynomial uses 66 training readings after four exclusions. The highest training reading is 18.28. Predict where the held-out readings will appear and choose **Reveal test**. The orange diamond at 109.71 appears near the top. The y limits stay at −25.52 and 115.19, and every training point keeps its pixel position. **Reveal source** also preserves the axes. The displayed training, test and whole-source MSEs are 1.202, 406.7 and 0.1506.
2. On **Gap filling**, import the [center-peak settings](center-peak.json). The source is 2 except for a short plateau at 10 between x = −0.025 and 0.025. Of 100 noiseless readings, the center mask hides 35, leaving 45 for training and 20 for testing. Both seeds are 23. Every available reading is 2. Choose **Reveal source** first, then **Reveal test**. The plateau appears inside the hatched gap and the y limits stay at 1.662 and 10.338. The constant fit has zero training and test MSE. Its gap MSE is 3.84 because 36 of the 600 evaluation positions miss the plateau height by 8.

The following captures show the same degree-7 fit immediately before and after **Reveal test**. Both leave six CSS pixels between each data extreme and its plot border. Blank space before a reveal can be the space a held-out reading or a hidden part of the source will occupy.

![Before Reveal test, the training points stay near zero and the axis already extends above 100.](observation-axes-test-hidden.png)

![After Reveal test, an orange diamond appears above 100 while the training points and axis labels stay in place.](observation-axes-test-revealed.png)

The clean checkout passed all 58 model tests, three browser checks and the exact polynomial reference. The browser checks covered both reveal orders, compression, the full-fit option, a flat source and a phone-size viewport. [Browser regression](../../tests/curve-classroom.browser.cjs) · [Student instructions](../../README.md#open-the-viewer)

## Export an applied experiment from the student viewer

The 3 December 2026 release check used app source `2fd457874931aa7c62e866a73ba8eab515978332`. Offline Chrome 158.0.8127.89 ran the classroom walkthrough from a clean checkout. In the extracted kit, **Export Python notebook** downloaded a degree-7 notebook from each curve exercise. The shared Cauchy draw on Model selection used 66 training and 30 test readings. The three-gap draw on Gap filling used 56 and 26. The five-fold worksheet downloaded a byte-identical copy of its notebook. The 32 files in the classroom ZIP matched the tested Git tree. Its SHA-256 is `26b4319c4b52cb4dbe753e9eb15b0b58df022ff0c362031f8c3346f61656f385`.

All 58 model tests, both browser tests, the exact polynomial reference and the nine-case notebook comparison passed. The two worked exercises reproduced their recorded results, including the comparison on 50 fresh datasets and the five-fold comparison at both noise levels. [Export settings and expected scores](#replay-a-downloaded-curve-experiment-in-jupyter) · [Five-fold results](#introduce-five-fold-cross-validation-on-one-sample) · [Student instructions](../../README.md#take-your-own-experiment-into-python)

## Introduce five-fold cross-validation on one sample

The five-fold notebook uses a degree-7 polynomial drawn with source seed 23, 100 Gaussian-noisy readings with measurement seed 23, and the viewer’s random 70/30 split. Each of the 70 training readings appears in exactly one validation group of 14. In each round, all degrees from 0 to 20 use the same 56 training readings. After averaging the five validation MSEs, the notebook refits the selected degree on all 70 readings and evaluates it on the 30 reserved test readings.

| Gaussian σ | Best degree in each round | Degree with lowest mean validation MSE | Mean validation MSE | Final test MSE |
| ---: | --- | ---: | ---: | ---: |
| 0.2 | 5, 7, 7, 7, 7 | 7 | 0.06135 | 0.06811 |
| 0.5 | 5, 7, 4, 7, 7 | 5 | 0.27498 | 0.66794 |

Separate Jupyter kernels reproduced the reference scores from the viewer’s polynomial solver at both noise levels. Offline Chrome opened the worksheet from the split panel and downloaded a byte-identical copy of the classroom notebook. [Student worksheet](../../five-fold.html) · [Run the reference checks](../../tests/check_cross_validation_notebook.py)

## Replay a downloaded curve experiment in Jupyter

On 3 December 2026, offline Chrome downloaded a notebook from each curve exercise in the notebook-export preview based on classroom milestone `0ef9fde`. A fresh Jupyter kernel ran each download in an empty working directory. Both rendered the source, readings, fitted curve and error plots. The Missing data notebook also plotted the available readings and shaded gaps. Both ran the final degree comparison on ten fresh datasets.

| Browser exercise and applied settings | Readings used for fitting | Test readings | Degree | Training MSE | Test MSE | Clean-source MSE |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Curve fitting, shared sine example, Cauchy noise, seed 23 | 66 | 30 | 7 | 1.20159426 | 406.70389388 | 0.15058274 |
| Missing data, Chebyshev polynomial source, Gaussian σ = 0.2, seed 41, three gaps totaling 15%, fixed split seed 0 | 56 | 26 | 7 | 0.03066420 | 0.05077649 | 0.00553320 |

The source score covers the whole interval in the first row and the gaps in the second. Both downloads reproduced all three browser scores. A separate nine-case check compared measured values, assignment of individual readings and MSEs across entire polynomial sweeps, including degrees 0–100 on 154 retained training readings. With three retained readings the sweep ended at degree 2. A region with no test readings produced an empty test score. [Reproducible browser–Python checks](../../tests/check_exported_notebook.py) · [Student instructions](../../README.md#take-your-own-experiment-into-python)

## Match the opening sine and step before adding noise

On 3 December 2026, Codex followed the student instructions in offline Chrome 158.0.8127.89. The two starting points were the home page in a clean Git export of app source `096e58ab08f67fbac31233fec8ee79c3e45e90f9` and the home page in the extracted classroom ZIP built from that export. This was an automated browser walkthrough. A student pilot of the new opening settings is pending.

1. Open `index.html`. **Curve fitting** shows 70 training and 30 test readings. Choose **Source separation**. The first draw contains a five-component sine source (S1), a five-step source (S2), four sensors, 256 readings per sensor over ten seconds and measurement seed 23. The sensor summary reports **Linear falloff** and **Gaussian (σ = 0.01)**. A selected sensor initially shows the measured points.
2. Choose **Compute principal components** and predict which source each of the first two scores resembles. Choose **Reveal sources**. PC1 explains 64.43% of sensor variance and most closely follows the step. PC2 explains 35.53% and most closely follows the sine. Put S2 beside PC1 to compare the jump locations. PCA uses the centered sensor columns. Only the reveal uses the simulated source values.
3. In **Sensor measurements**, enter standard deviation **0.5** and fixed seed **23**, choose **Apply changes**, compute again and reveal. The two recordings use the same source realizations, weights, sample times and noise draws. Increasing the scale of that noise weakens both matches.

| Gaussian σ | PC1 with sine | PC1 with step | PC2 with sine | PC2 with step |
| ---: | ---: | ---: | ---: | ---: |
| 0.01 | +0.424 | +0.901 | +0.905 | −0.434 |
| 0.5 | +0.377 | +0.639 | +0.538 | −0.308 |

![The first two component scores, both original waveforms and the color-coded matrix for the opening recording.](opening-pca-matches.png)

Both copies produced the displayed table offline. The clean export passed 58 model tests, both browser suites, the exact polynomial reference and the Python notebook comparison on 50 fresh datasets. A separate NumPy calculation checked the PCA matches on 50 noise seeds. The classroom ZIP contained 29 files. All 28 copied files matched the export byte for byte, and the remaining file was the executed notebook reading copy. The reviewed ZIP has SHA-256 `c8240bca01bdcfdd3e9517269a86538d3d9ef54b7926bfce7da36719afb4b0de`. [Noise-seed results](../scientific-journal.md#which-distance-rule-gives-two-recognizable-opening-components) · [Browser assertions](../../desktop/smoke.test.mjs)

## Inspect a sensor before revealing its clean mixture

In this earlier trial, the four-sensor recording used inverse-distance weights, Gaussian σ = 0.5 and seed 23. E1 showed 256 measured points. **Show clean mixture** overlays the noiseless signal for E1. E2 opens with points, and returning to E1 restores its overlay. A new recording hides the overlay for every sensor. Changing the Gaussian standard deviation with the mouse or keyboard arrows gave 1.1 and 1.3 from 1.2, and 1.2 and 1.3 from 1.21.

After **Compute principal components** and **Reveal sources**, the first row showed +0.590 and +0.698 in two shades of blue. Flipping PC1 changed both signs and both cells turned orange. Swapping the sources moved the numbers and colors together. A component with zero variance showed a gray dash.

In the Pulse and Burst editors, **Event counter** comes first and the fixed seed last. A 30-event preview includes all 30 events and their quiet intervals. The full-recording checkbox switches to ten seconds and back to the chosen count. Editing the count after computing PCA preserved the scores. [Offline browser checks](../../desktop/smoke.test.mjs) · [Event timing and measurement checks](../../tests/event-sources.test.cjs)

## Start with one comparison and repeat a draw

Open each exercise offline. **Measurements in this split** shows 70 training and 30 test readings on Curve fitting, or 63 and 27 with the default center gap on Missing data. The test responses and clean source start hidden. One **Compare models 0–20** produces 21 polynomial fits. Edit the maximum degree to 8. **Apply changes** now runs degrees 0–8. **Discard changes** instead restores the previous settings and scores.

On Curve fitting, open Source, discard an incomplete wave count and choose **Generate new source**. Its five frequencies change while the measurement locations stay fixed. In Data, **Generate new data** takes a fresh sample. In Training–test split, **Generate new split** reassigns the same readings. Export and import that split and check its reading pairs. Try fixed seed 0 for source and split, then repeat generation. Fixed seeds reproduce their respective draws. Try each of the one-, three- and ten-region holdouts. Their action row appears when the settings are edited. Only a random holdout offers a new split.

On a seeded Cauchy experiment, toggle **Smooth lines (3 models)** and check the raw dots, selected scores and ranks. The lines show a centered three-model average. Switching tabs with an exported file restores the graph setting and scores. The offline Chrome walkthrough also checks the two graphs at 1280 × 720 and 1366 × 768 and visits all four exercises. [Classroom walkthrough](../../tests/curve-classroom.browser.cjs) · [Cross-exercise smoke test](../../desktop/smoke.test.mjs)

## Accepting the first source

On 2 December 2026, offline Chrome 158.0.8127.89 opened the classroom ZIP at 1280 × 720. **Accept source** appeared above the fields on both curve pages and opened **Compare models 0–20**. The browser test also checked keyboard acceptance, an incomplete wave count disabling both source buttons, and acceptance of a polynomial chosen before the first draw. In Source separation, accepting the current source closed its editor. All four exercises and the Python worksheet displayed the browser edition’s credit below the page content. [First-run check](../../tests/curve-classroom.browser.cjs) · [Source editor walkthrough](../../desktop/smoke.test.mjs)

## Compare a filtered fit and replay its settings

On 2 December 2026, Codex ran this walkthrough in Google Chrome 158.0.8127.89, offline, from a clean Git export of app source `516054cbf1fb88dc4ac405ea3f92586fe47a236b` and from the extracted `signals-and-models-classroom.zip`. The two copies reproduced both rows of the table. The instructor has tried the local viewer. The classroom exercise with students is the next check.

1. Open `missing-data.html`. Use **Import settings** to load `classroom/cauchy-curve.json`. It opens **Curve fitting** with five sine frequencies, 100 observations, Cauchy noise of scale 0.4, measurement seed 23 and a random 30% holdout. The imported fit uses degree 7 from the 0–20 sweep, with 5% training exclusion. Test and source start hidden. [Settings file](../../classroom/cauchy-curve.json)
2. Choose **Reveal test results** and **Reveal source**. With compression enabled, ten of the 100 visible readings sit at the borders. **Show outliers** restores their original positions. The selection and all three scores are identical in the two views. [Laptop view after both reveals](classroom-outliers.png)
3. In **Model**, clear **Ignore outliers**, click **Compare models 0–20** and select degree 7 again in the error table. Export the settings, reopen them from **Missing data** and check the counts, selected fit, reveals and scores.

| Training exclusion | Training readings used | Training MSE on those readings | Test MSE on the same 30 readings | Source MSE at the same 600 positions |
| --- | ---: | ---: | ---: | ---: |
| 5% | 66 of 70 | 1.202 | 406.7 | 0.1506 |
| Off | 70 of 70 | 12.72 | 421.2 | 1.463 |

An independent fit with NumPy’s `Polynomial.fit` at degree 7 reproduced both rows to the displayed precision. It used the browser’s measured pairs and assignments, ranked absolute deviations from median training y, and refitted after omitting the largest four. On the filtered fit, the single test reading at x = −0.95446 contributed 98.87% of the test sum of squared residuals. [Interpretation](../scientific-journal.md#why-can-a-close-curve-fit-still-have-a-large-test-error)

All 54 automated model and settings tests, both offline Chrome tests, the exact-arithmetic reference and the notebook comparison passed on the clean export. The notebook matched seed 23 and all 50 fresh datasets. Browser checks cover import in both directions, invalid files, a fully masked draw, five ranks per revealed target, and both plots at 1366 × 768 and 1280 × 720. [Browser test](../../tests/curve-classroom.browser.cjs) · [Range checks](../../tests/interpolation.test.cjs) · [Settings and median checks](../../tests/classroom-settings.test.cjs)

The classroom ZIP used for the trial has SHA-256 `a6109dd1dd239725623a431de9dd6a71b2386d96efb1a094ce895ab56da4341f`. The local milestone archive is named `signals-and-models-classroom-ca66f2c.zip`. Its 26 copied files matched the Git export byte for byte. Its generated HTML worksheet contained the same editable notebook. [Build the classroom kit](../../README.md#classroom-exercise)

## Recover the original curve before reconstructing gaps

On 2 December 2026, Codex ran the student workflow in offline Chrome 158.0.8127.89 and in the packaged Apple Silicon app with Electron 45.5.0. The HTML, JavaScript and desktop build inputs came from `855fff5d8e160f3fb76a03b60261c92bc9c20c31`. The browser test also runs against a clean Git export. These are automated and browser trials. The student pilot follows.

1. Open **Curve fitting → Open worked example**. It uses the two-wave source, 80 readings, Gaussian σ = 0.2, measurement seed 23 and a random 30% holdout. Compare polynomial degrees 0–12. Pick degree 7 or 12, reveal the test set and then reveal the source.

   | Degree | Training MSE (56 readings) | Test MSE (24 readings) | Whole-curve MSE (600 positions) |
   | ---: | ---: | ---: | ---: |
   | 7 | 0.05851 | 0.1015 | 0.04646 |
   | 12 | 0.04095 | 0.2160 | 0.1254 |

   The source stayed out of both the plot trace and its y range after measurement, including when test readings were visible. Revealing the source restored its full trace. In a separate default draw, all 100 readings reached the split, with 70 allocated to training and 30 to test. [Worked-example screenshot](whole-curve-recovery.png)
2. Open **Missing data**. Use the default degree-five polynomial source, 100 readings, Gaussian σ = 0.2, seed 23, a 10% center gap and a random 30% holdout. The mask leaves 90 readings, giving 63 training and 27 test. Compare degrees 0–20. Degree 5 gives training MSE 0.04378, test MSE 0.03749 and gap MSE 0.005956. In this draw, the three lowest test errors are at degrees 7, 6 and 5. The three lowest gap errors are at degrees 9, 10 and 8. The two rankings answer different questions on the very same fit. [Missing-data screenshot](missing-gap-recovery.png)
3. On those measurements, apply **Both edges**, split, and choose **Linear interpolation** with no smoothing. Revealing the source displays the complete dashed curve and reports zero of 600 gap positions covered. Applying **None** restores the readings and reports that there is no gap to score. The source can still be revealed. For an interior gap, the four-reading box fixture gives 3.5 when smoothing first and 2 when interpolating first. [Numerical fixtures](../../tests/interpolation.test.cjs)
4. Change the mask percentage on an existing fit, fold the panel, reopen it and discard the edit. The chosen fit, scores and seed persist. The desktop and browser checks repeat this with a sensor-count draft and computed PCA. In a 390-pixel viewport, both curve plots measured 287 pixels high and the page fit the viewport width. [Offline interaction checks](../../desktop/smoke.test.mjs)

All 50 numerical and model tests passed, including changing held-out and clean responses while checking that interpolation predictions stayed fixed. The exact Python reference passed. The Python notebook matched the browser on the worked sample and all 50 fresh datasets. The offline classroom ZIP contains both HTML entry points and their shared scripts.

## Browsing sources and sensors on one recording

**2 December 2026.** Codex followed the student exercise in an automated walkthrough using Chrome 158.0.8127.89. The browser opened `index.html` offline from a clean export of `c97cc63adb8c11e98e92ac5bc3fd778e5db092ac`. The question was whether a student could move between the source waveforms, sensor readings and PCA results while comparing the same recording. [Student instructions](../../README.md#source-separation)

1. From the home page, open **Source separation**. Keep the five-component sine (S1) and the five-step function (S2). Increase the sensor count from four to six. Keep inverse-distance weights, Gaussian noise with σ = 0.5 and measurement seed 23. Inspect E6. Each sensor has 256 readings on the same ten-second interval.
2. Choose **Compute principal components**, predict which source PC1 resembles, then **Reveal sources**. All six components have measurable variance. PC1 explains 60.14% of the sensor variance. Its signed correlations with the clean sine and step sources are +0.615 and +0.708 respectively.
3. Fold the system panel and select S2 under **Other signals**. The staircase fills the main preview while the other seven waveforms remain available below it. Reopen the system panel to see S2 selected on the ring. Switch to a sensor and back. The measurement seed and the entire correlation table stay the same.
4. Change S2 from five jumps to three in the editor. Browse another signal and return to the draft. **Cancel edit** restores the five-step source and preserves the PCA table. Repeat the edit and choose **Use this source**. The three-step source takes effect and the previous PCA result clears.

![Source S2 selected on the six-sensor ring. The five-step waveform is enlarged, the other signals appear below, and the folded panels show the source and measurement settings.](browsing-sources-and-sensors.png)

With four sources and twelve sensors, all 15 other waveforms were reachable below the preview. The browser walkthrough checked layouts from 390 to 1,370 pixels wide. All 44 model tests, the exact polynomial reference and the Python notebook comparison passed. A classroom pilot can now ask students to explain what the two correlations tell them about PC1. [Sensor and PCA tests](../../tests/source-separation.test.cjs)

## Comparing sensor counts on pulse and burst sources

**2 December 2026.** An automated Chrome 158.0.8127.89 walkthrough opened `index.html` from the extracted offline classroom ZIP, built from a clean export of `a2038c28e84b213eab23819e4239dee6d14c09ce`. It followed the [student exercise](../../README.md#try-heartbeat-and-muscle-activity). A student pilot is pending.

1. In Curve fitting choose **Pulse → Heartbeat**. Inspect one event, zoom out to three and back. The first waveform reappears exactly. Choose **Eye blink**, set the paired blink chance to 100%, accept it, generate data, apply a split and fit a polynomial.
2. Open **Source separation**. The initial sine and staircase draw uses four sensors, seed 23, 256 readings, inverse-distance weights and Gaussian σ = 0.5. All four components have measurable variance. PC1 explains 62.76% and has correlations +0.590 and +0.698 with the originals.
3. Edit S1 to **Pulse → Heartbeat** and S2 to **Burst → Diaphragm muscle**. Keep the preset parameters and source seeds (23). Switching between muscle and regular vibration preserves the edited timing. A new source seed changes the waveform. Replaying the original seed reproduces it. The three-burst preview extends to 11.59 s. Sensor measurements use the first ten seconds.
4. Choose linear falloff and 2,001 observations, then replay measurement seed 23 with Gaussian σ = 0.5. Compute PCA and reveal the sources for two, four and six sensors. The table gives signed Pearson correlations on the same times. The opposite sensors shared by all three arrays receive exactly the same readings.

| Sensors | PC1 with heartbeat | PC1 with muscle | PC2 with heartbeat | PC2 with muscle |
| ---: | ---: | ---: | ---: | ---: |
| 2 | −0.226 | +0.514 | +0.436 | +0.213 |
| 4 | +0.185 | +0.596 | +0.522 | −0.155 |
| 6 | +0.198 | +0.655 | +0.585 | −0.185 |

The walkthrough also opened the twelve-sensor array with four sources, inspected sensor 12 and reduced the source count to three, then one. The sensor control and selected trace moved within the respective limits of nine and three. With one source and zero noise, PC1 explained 100%. All sixteen buttons in the largest array were visible and separate at viewport widths of 390, 820, 1,100 and 1,370 pixels. [Twelve-sensor ring](twelve-sensor-ring.png)

![One heartbeat with quiet time before the P wave and after the T wave.](heartbeat-preview.png)

![Three seeded diaphragm bursts and their intervening quiet intervals.](diaphragm-preview.png)

All 44 model tests, the exact polynomial reference and the notebook comparison passed. A separate NumPy calculation reproduced the eigenvalues and absolute source correlations for noisy arrays of four, six and twelve sensors within 2 × 10⁻¹². The Chrome trial raised no browser errors and requested no network resources. The Apple Silicon app extracted from its ZIP passed its offline smoke test. The classroom ZIP contains 19 files and has SHA-256 `6ceb50df53544a2131625219e558ee8698c29cc1808b5f64f45895091e4b1b31`. [Event tests](../../tests/event-sources.test.cjs) · [Sensor and PCA tests](../../tests/source-separation.test.cjs)

## Source separation on a sensor ring

**2 December 2026.** An automated walkthrough followed the student instructions from `index.html` in Google Chrome 158.0.8127.89, first on a local web server and then directly from the extracted offline classroom ZIP. The package was built from a clean export of `10a08c345880707bc3f52010f64a8c0964c614a3`. [Student instructions](../../README.md#source-separation)

1. Choose **Source separation**. Keep the five-frequency sine (S1), five-step function (S2), four sensors, inverse-distance weights, 256 readings over ten seconds, seed 23 and zero noise. Select two different sensors and inspect the weights shown alongside their mixtures.
2. Choose **Compute principal components**. Two components have measurable variance. Before the reveal, predict which source PC1 resembles. Choose **Reveal sources** and compare the time-aligned waveforms with the signed correlations below.
3. Flip PC1’s sign and swap the source order. Each sign or column follows the corresponding trace. Edit S2 to a driven pendulum and accept it. The previous PCA result clears. Reduce the experiment to just S1 and recompute. PC1 now explains 100%.
4. Try eight sensors, inverse-square weights, Gaussian noise with standard deviation 0.2, and 300 readings. For sensor 8, measurement seed 1234 reproduced the same plotted samples after a fresh draw. With a constant zero source and zero noise, the page explained why the recording has no variance to analyze.

| Default component | Explained variance | Correlation with sine | Correlation with staircase |
| --- | ---: | ---: | ---: |
| PC1 | 85.61% | +0.604 | +0.790 |
| PC2 | 14.39% | +0.797 | −0.613 |
| PC3 and PC4 | 0% each | Undefined | Undefined |

![Four sensors around two sources, the component scores beside the original traces, and their signed correlations.](source-separation.png)

All 38 automated browser-model tests passed, including a separate analytical mixture with exactly 90% and 10% explained variance. The exact polynomial reference and the classroom notebook’s 50-draw comparison also passed. The walkthrough covered a 390-pixel viewport, loaded no external resources, and raised no browser errors. The Apple Silicon desktop package passed its offline smoke test including PCA and its code-signature check. The classroom ZIP contains 18 files and has SHA-256 `e1a6481a92d9e33bcde322a7435424f9aa571c2b7ac09d0ec9979d7430961e40`. A student pilot is still open. [PCA numerical tests](../../tests/source-separation.test.cjs) · [Analytical mixture](../scientific-journal.md#when-does-a-high-variance-component-mix-two-sources)

## From a center gap to a held-out prediction

**1 December 2026.** An automated classroom walkthrough opened `index.html` from the extracted classroom ZIP in offline Chrome 158.0.8127.89. All 14 distributed files matched a clean export of `6afb0171ce78a97bf6c33f16939606fed71c163e`. The [student instructions](../../README.md#open-the-viewer) follow the same steps.

1. Choose the default degree-five polynomial in **Source**, then **Use this source**. Generate 100 measurements with Gaussian σ = 0.2 and measurement seed 23. The default **One large center gap** hides the middle 10 readings in x order. The hatched interval covers 12.83% of the x range on this draw. Predict how many of the remaining 90 readings a 30% holdout will use.
2. Choose **Continue to split**. The Missing data panel folds, keyboard focus moves to Split, and the preview shows 27 of 90. Choose **Apply split** to assign 63 readings to training and 27 to testing.
3. Keep the polynomial endpoint at degree 20 and choose **Fit 0 to degree**. The sweep produces 21 rows. Before revealing the test errors, choose between degrees 5 and 20. Degree 5 had training MSE 0.04378 and test MSE 0.03749. Degree 20 improved training MSE to 0.03551 and increased test MSE to 0.06038. Both test scores use the same 27 noisy held-out readings. Repeat with a fresh seed to see whether the ranking recurs.

![The 100-reading exercise after measurement. The hatched center holds ten missing readings, and Continue to split is visible below the count of 90 available.](continue-to-split.png)

The separate **Open worked example** reproduced the notebook's 56 training and 24 test readings. Test MSE was 0.1015 at degree 7 and 0.216 at degree 12. The Python worksheet opened, its notebook download matched the checked-in notebook byte for byte, and the forecasting page reproduced the default ARMA(1,1) test MSE of 5.298.

All 34 model tests, the exact Python reference, the notebook comparison over 50 fresh draws and the packaged Mac smoke test passed. The classroom ZIP has SHA-256 `a265f721035d738dc25f42f32fa88690c80c99a6de0fc234ff925364bc600f9b`. The Apple Silicon ZIP has SHA-256 `f639bed507b0cf8c710fd5e0af415cfb770d3ce643055f1fc32601a953a7e99b`. A student pilot and an interpolation baseline are the next teaching checks. [Desktop test](../../desktop/smoke.test.mjs) · [Roadmap](../../ROADMAP.md)

**Public delivery, 1 December 2026.** GitHub Pages served the repository root from `main` at revision `ffe89cb891b633244c3c2bb8cfc1edb8604e96fa`. In a fresh Chrome session without a GitHub login, the same exercise reproduced the 63/27 split and both polynomial scores. The worked example and forecast page also reproduced their scores. The worksheet downloaded the matching editable notebook. All 14 student-facing files fetched over HTTPS were byte-for-byte identical to the clean export. [Live viewer](https://vnannen.github.io/signals-and-models/) · [Live Python worksheet](https://vnannen.github.io/signals-and-models/worked-notebook.html) · [First deployed revision](https://github.com/vnannen/signals-and-models/commit/ffe89cb891b633244c3c2bb8cfc1edb8604e96fa)

## Sweeping four model families to 20

**1 December 2026.** An automated walkthrough opened the extracted classroom ZIP in offline Chrome 158.0.8127.89. The ZIP and Apple Silicon app were built from a clean Git export of `dcc60f0b3a0cb78fa624879b465e3fffb6c9be0c`. [Student instructions](../../README.md#open-the-viewer)

1. Choose the degree-five polynomial source. Measure 100 readings with Gaussian σ = 0.2 and seed 23. Hide 10% in one large center gap and apply the random 30% holdout. The same 63 training readings fit every candidate. The same 27 held-out readings supply the test MSE.
2. Select each model family in turn. Leave the displayed complexity at 20 and choose **Fit 0 to degree** or **Sweep fits**. Predict where test error will be lowest before choosing **Reveal test results**. The spline sweep includes the training mean and the straight line with zero interior knots. The tree sweep starts at one leaf. Trigonometric regression uses period 2.

| Model at the sweep endpoint | Fitted size | Training MSE | Test MSE | Lowest test MSE in this sweep |
| --- | --- | ---: | ---: | --- |
| Degree-20 polynomial | 21 coefficients | 0.03551 | 0.06038 | 0.03731 at degree 7 |
| Natural cubic spline with 20 interior knots | 22 coefficients | 0.03590 | 0.06263 | 0.03209 at 6 knots |
| Trigonometric regression with 20 harmonics | 41 coefficients | 0.02150 | 707,574 | 0.03821 at 5 harmonics |
| Regression tree with up to 20 leaves | 20 fitted leaves | 0.01522 | 0.06457 | 0.05184 at 13 leaves |

![Regression tree with 20 leaves on seed 23. Training error falls through the sweep while the lowest test error occurs at 13 leaves.](sweep-models.png)

Independent fits to the browser's training rows reproduced the four minima and endpoint errors using NumPy least squares, SciPy natural cubic splines with linear tails and scikit-learn regression trees. The 20-harmonic fit has full column rank on this sample. Its largest held-out error occurs at x ≈ −0.0555, where it predicts about −4,263 for a reading of 0.166. Repeating the exercise on another seed tests how much the result depends on the draw.

3. Increase the random holdout to 90%. Nine distinct training positions remain. The viewer explains the resulting limits of degree 8, seven interior knots, four harmonics and nine leaves. All four sweeps completed at those limits. Returning to a 30% holdout restored 20. A manually chosen spline limit of 24 also returned to 24 after the same round trip.

All 34 model tests, the exact Python reference and the notebook comparison passed. The fixed notebook example still fit degrees 0–12 on 56 training readings and reproduced its errors on 24 held-out readings. A separate offline trial launched the extracted Apple Silicon app and exercised all four sweeps. The 14 classroom ZIP files matched the clean source export, and the extracted app passed signature verification. The classroom ZIP has SHA-256 `8286bd0677a4176b327cd61a32f98772813597eecaf7282754f6a23e797f78d6`, and the Apple Silicon ZIP has SHA-256 `02e6c4814e81927437cccfd3e6c42462cf320b7c6a5e406c1a6f1ea5d5a07ea1`. [Desktop regression check](../../desktop/smoke.test.mjs)

## Overfitting on a degree-five source

**1 December 2026.** Codex opened the extracted classroom ZIP's `index.html` in offline Chrome 158.0.8127.89. The ZIP and Apple Silicon app were built from a clean Git export of `1fb0eb5f77aa1c89fa861ea1f4db683a9e43a052`. [Student instructions](../../README.md#open-the-viewer)

1. On a fresh page the sine source has five distinct frequencies with nonzero amplitudes. **Step function** loads five distinct jumps, and **Polynomial** loads six coefficients with a nonzero fifth-degree term. Choose **Polynomial** and accept the source.
2. Keep 100 observations and Gaussian noise with σ = 0.2. Generate with measurement seed 23. With **One large center gap** at the default 10%, 90 readings remain. Apply the default random 30% holdout. This allocates 63 readings to training and 27 to testing.
3. Under **Polynomial**, click **Fit 0 to degree** with the degree set to 10. Ask which of degrees 5 and 10 students would choose from training error alone. Reveal the test results and inspect both fits on the same readings.

| Fitted degree | Coefficients | Training MSE | Test MSE |
| ---: | ---: | ---: | ---: |
| 5 | 6 | 0.04378 | 0.03749 |
| 10 | 11 | 0.04042 | 0.05539 |

![Degree-ten fit on the noisy degree-five source, with the center masked and separate training and test errors plotted across eleven model sizes.](overfitting-defaults.png)

4. Repeat the same experiment for measurement seeds 1000 through 1049. For each draw, score degrees 5 and 10 on its common split. Degree 10 gave the lower training MSE on all 50 draws and the lower test MSE on 10 draws. Degree 5 gave the lower test MSE on the other 40. Independent NumPy least-squares fits on the same rows reproduced both scores on every draw and on seed 23.

The browser walkthrough also checked a 10% mask at both edges, in three gaps and in ten gaps. Each hid 10 of the 100 readings. Trigonometric regression opened at 10 harmonics and returning to Polynomial restored degree 10. The notebook's **Open worked example** loaded two waves, 80 readings and a sweep through degree 12, reproducing the published results. [Notebook comparison](../../tests/check_classroom_notebook.py)

All 34 model tests, the exact Python reference and the offline test of the extracted Mac app passed. The desktop regression checks at `62fd40f42d7e4f138751ad7634767532da582e80` also verify that the 80-reading worksheet can form eight separate gaps when only eight readings are hidden. The packaged inputs match the tested app revision. The classroom ZIP has SHA-256 `81f93097cf1c33b505665f665cacff3bed345cc23368a85ca14a3104841c2041`, and the Apple Silicon ZIP has SHA-256 `9f00f34bc97ff8684307a16032b766c03db716214694b0d6427c75d08d4476ad`. [Desktop checks](../../desktop/smoke.test.mjs)

## Twenty percent missing across all gaps

**1 December 2026.** Codex tested Signals & Models from a clean Git export of `df6f2d5073275ea5ee920367300752d2facdea5d`. The automated walkthrough opened the student ZIP's `index.html` in offline Chrome 158.0.8127.89 on an Apple Silicon Mac. [Classroom instructions](../../README.md#open-the-viewer)

1. Accept the two-component sine source. Generate 300 readings with Gaussian σ = 0.2 and measurement seed 23. The initial **None** setting exposes all 300. Select each gap pattern at its default 20% total. Both edges hid 30 readings apiece, one center gap hid 60, **three medium gaps** hid 20 each, and **10 small gaps** hid 6 each. Every pattern left 240 available. At 35%, the three- and ten-gap patterns each hid 105. Choosing **None** restored the original positions and noisy responses.
2. Select **10 small gaps** at 20%. For each split, hold out 30% of the available readings. For the single central region, start with the initial endpoints and use **Set region size** at 30% of **Available readings**. This gives [−0.32239, 0.325479]. All four splits produced 168 training and 72 test readings.
3. Fit polynomial degree 7 on the training readings for each split. Reveal the noisy test readings and the clean source in the gaps. The test MSEs were 0.06410 for random readings, 1.2562 for one central region, 0.16661 for three regions and 0.07381 for ten. For the random split, the training MSE was 0.08517 and the clean-source MSE inside the gaps was 0.01262.

![Signals & Models showing 10 small gaps at 20% with 60 missing readings, 240 available readings and the degree-seven fit.](twenty-percent-missing.png)

All 33 JavaScript tests and the exact Python reference passed. The Python notebook reproduced the 20% center mask on 80 readings and the comparison across 50 fresh datasets. The extracted Mac app passed strict signature verification and its offline test, including both renamed patterns. The classroom ZIP has SHA-256 `127dde15df7c58c249617aedd86b5b666b02fee7b9aac3ca4bdf5dc0adcaca49`. The Apple Silicon ZIP has SHA-256 `9741afddca5424f6365de80b2a0dd1bdd3070039cea1095467fdc00d0932db3b`. [Model tests](../../tests/missing-data.test.cjs) · [Notebook comparison](../../tests/check_classroom_notebook.py) · [Desktop test](../../desktop/smoke.test.mjs)

## Compare equal-count masks and holdouts

**1 December 2026.** Codex opened the extracted classroom ZIP in offline Chrome 158.0.8127.37 on an Apple Silicon Mac. The kit was built from a clean Git export of `d5d70973e246e129fd8a88cdffd92157446dd1fc`. This was an automated browser walkthrough. [Student instructions](../../README.md#open-the-viewer)

1. Accept the default two-component sine source. Generate 300 readings with Gaussian σ = 0.2 and measurement seed 23. At 25% missing, both edges, one center gap, three gaps and ten gaps each hid 75 readings. Their widths covered 26.45%, 27.66%, 21.25% and 24.76% of x respectively. Changing to 35% hid 105. Choosing **None** restored the original 300 x and y values.
2. Select ten missing gaps at 25%. Try each split on the 225 available readings. Set the automatic test percentage to 30. For the single region, start from the default endpoints and use **Set region size** at 30% of available readings. This gives [−0.32239, 0.329609]. For all four designs the readout counted 68 test readings (30.22%), leaving 157 for training.
3. Fit through polynomial degree 12, inspect degree 7 and reveal both scores. For each split the model is refitted to its training observations. Test MSE uses the held-out noisy measurements. Source MSE uses the same clean curve evaluated across the ten missing intervals.

| Test design | Median distance to nearest training x | Training MSE | Test MSE | Source MSE in gaps |
| --- | ---: | ---: | ---: | ---: |
| Random readings | 0.00404 | 0.08084 | 0.07360 | 0.01365 |
| One central region | 0.16583 | 0.04782 | 1.1971 | 0.33934 |
| Three regions | 0.05213 | 0.06750 | 0.17421 | 0.03638 |
| Ten regions | 0.01215 | 0.08389 | 0.06823 | 0.01379 |

![Offline viewer showing ten hatched missing intervals, ten test regions, 68 of 225 available readings held out and the selected degree-seven polynomial.](equal-count-holdouts.png)

The walkthrough also checked the 10-step, degree-10 polynomial and 10-component sine headers, all measurement noise labels, the selected model degree, the two reveals and the original 80-reading worked example. At 100% missing, the split control was disabled. All 33 model tests and the exact Python reference passed. The Python notebook matched the viewer for the 25% center mask on seed 23 and reproduced the original paired comparison across 50 fresh draws. [Percentage and split checks](../../tests/missing-data.test.cjs) · [Notebook comparison](../../tests/check_classroom_notebook.py)

The student ZIP contains 14 files and has SHA-256 `783be427d4d9cf757c95a4b8e005125c8c9ed57b5a4dc2951a7abf96cb4a8407`. The Apple Silicon ZIP from the same source has SHA-256 `1c6e9888ef925cb82e91119f02913b21ccc76320916cfc885df43299ceaf2d1f`. The extracted Mac app passed signature verification and the offline desktop test for fitting, opening the worksheet and forecasting an imported CSV.

## One sample and 50 fresh draws

**1 December 2026.** Codex built the classroom ZIP from a clean Git export of `6e571759d1bdce05951acbb41033f6fa6dca6bc5`. The rehearsal used the extracted `index.html` in offline Chrome 158.0.8127.37 on an Apple Silicon Mac. A local Jupyter kernel ran every code cell in order to produce the reading copy. The student download contains the same editable notebook with its outputs cleared. [Classroom instructions](../../README.md#classroom-exercise)

1. Choose **Open worked example**. Keep the two-wave source, 80 uniform positions, Gaussian y noise with standard deviation 0.2, seed 23, no missing interval and a random 30% test split. Predict which degree will do better before choosing **Reveal test results**. Chrome showed 56 training and 24 test readings. Training and test MSE were 0.05851 and 0.1015 for degree 7, and 0.04095 and 0.216 for degree 12.
2. Choose **Worked example in Python**. The worksheet opened in a second tab while the fitted curve and scores stayed in the first. **Download the editable notebook** saved a byte-for-byte match of the project notebook. The four plots, result tables and seed-replay code were accessible offline. The worksheet also opened in a separate window of a temporary Electron build and left the original fit in place.
3. Keep the source, count, noise distribution, mask, split fraction and the two candidate degrees fixed. For each seed from 1000 through 1049, generate new positions and noise, split the new sample and fit both candidates anew. Degree 7 had lower test MSE on **27 of 50** draws, and degree 12 on **23 of 50**. On seed 1022, the test x range extended beyond both training extremes. Replaying this seed in the viewer gave degree 12 a training MSE of 0.03565 and test MSE of 360.6. A win count and the magnitude of a loss describe different aspects of performance.

![Test mean squared errors for degrees 7 and 12 on each of 50 fresh draws. The highest point belongs to degree 12 on seed 1022.](repeated-polynomial-errors.png)

The cross-language check compared every x, noisy y, split assignment and both MSEs on the 51 seeds. It also checked the center-mask variant for seed 23. NumPy's ordinary least-squares fit matched the viewer's high-precision fit at the two teaching degrees within relative tolerance 10⁻⁸ and absolute tolerance 10⁻¹¹. The 31 JavaScript tests, the exact Python exercise and the Electron smoke test passed. The delivered ZIP had 14 files and SHA-256 `d8a48b018c0f54b376dabab7b70ba569898c324a9c06ae3864f51fd83cc4f846`. Student feedback is still to be collected. [Cross-language check](../../tests/check_classroom_notebook.py) · [Next teaching milestone](../../ROADMAP.md#compare-missing-data-patterns-on-one-measurement-draw)

## Apply different gaps to one measurement draw

**30 November 2026.** Codex tested the curve-fitting page in Google Chrome over localhost. The final walkthrough, screenshot, 31 automated checks and exact Python exercise used a clean Git export of `081ca4cfe0f604da5cfceb222d87b614404a047a`. Earlier trials in this log used the revisions named in their entries. In particular, their gap recipes drew replacement points until they reached the requested count.

1. Select **Driven pendulum** with source seed **23** and 1,000 intervals. Increase damping from **0.2** to **0.25**. Increase drive amplitude from **0.5** to **0.6** with the up-arrow key and drive angular frequency from **0.67** to **0.68**. Each edit changed the preview. The final values at −1, 0 and 1 were **−0.01126**, **2.825** and **−8.43**. The editor also accepted the typed frequency 0.6812345.
2. With the frequency at **0.68**, choose **Use this source**. In **Measurements**, select **Cauchy**, scale **0.2**, and **300** observations. Generate with measurement seed **23**. The full draw is now available. Select each missing pattern on this same draw.

| Missing pattern | Missing readings | Available readings |
| --- | ---: | ---: |
| None | 0 | 300 |
| Both edges | 72 | 228 |
| One large center gap | 71 | 229 |
| Three smaller gaps | 86 | 214 |
| Ten very small gaps | 67 | 233 |

3. Choose the **center gap**, then open **Split** and select **Select an x-region**. The initial interval [−0.25, 0.25] covers **25% of x** and contains **0 of 229 available readings**. Dragging or editing either endpoint updates both percentages before applying the split. Applying the initial band explains the empty test set beside the plot.
4. With the band initially centered, choose a target of **25%** of **Available readings** and click **Set region size**. The band contains **57 of 229** (24.89%) and covers **44.85%** of x. Change the target to **35%** and resize. The endpoints become **−0.537619** and **0.532786**, with **80 of 229** readings (34.93%) across **53.52%** of x. Sizing to **35% of X range** around this midpoint instead includes **26 of 229** (11.35%).
5. Apply the **35% of available readings** split and fit a polynomial of degree **5**. Reveal both scores. There are **149 training** and **80 test** readings. Chrome displays MSE **23.34** for training, **2.705** for test and **11.29** against the clean source in the masked center. The 71 masked responses belong to neither partition.

![Five foldable stages, the seed of the complete draw, the live size of a regional holdout and its fitted curve.](measure-mask-split.jpg)

Folding the split or source section preserved the scores. Discarding an edited pendulum returned to the fitted experiment. Choosing **None** restored all 300 readings and cleared the old split and scores. The automated checks also compare the coordinates, noisy values and order of each restored point. The separate worked example retained its degree-12 test MSE of 0.216. A student pilot is still open. [Mask and percentage checks](../../tests/missing-data.test.cjs) · [Generator parameter checks](../../tests/source-generators.test.cjs)

## Recreate a source and measure its trajectory

**30 November 2026.** Codex tested `index.html` in Google Chrome over localhost from a clean Git export of `a4ab5cc0b0008e6fc4c546b0a8b96cd4c9da2f55`. The two checks were to reproduce a source of chosen complexity and to take fresh measurements of a historical time series while preserving the original trajectory.

1. Select **Polynomial**, set the degree to **7**, enter **23** in **Source seed (optional)** and click **Randomize parameters**. Chrome showed **0.2636**, **−0.9619** and **0.1799** at x = −1, 0 and 1. Drawing again with that seed gave the same values. Clearing the seed and drawing twice gave two different seeds. Every Chebyshev weight was editable.
2. With the same seed, draw **4** sine frequencies. The preview gave **0.1039**, **0.05674** and **0.2736**. Draw a step function with **6** jumps. The second jump was **+0.18966** at x = −0.43479 and the fourth was **+1.31461** at x = 0.23456. Making two jump locations identical displayed an explanation. Replaying the seed restored the six-jump source.

![A random polynomial of degree seven, its eight weights, source seed and three preview values.](random-polynomial.jpg)

3. Select **Lorenz attractor** and leave the default source seed **23**, **1,000** time intervals and process noise width **0.5**. Accept the source. Select **Three smaller gaps**, **300** observations and Gaussian measurement noise with standard deviation **0.2**. Under **Use a specific seed**, enter **17** and generate. Apply the **30% random split**, fit **polynomial degree 7** and use both reveals.
4. Chrome showed **210 training** and **90 test** observations. The mean squared errors were **14.19** for training responses, **10.63** for held-out responses and **23.66** against the clean trajectory at 600 positions in the gaps. Reaccepting the same source preserved the scores. Generating new measurements cleared the split and gave another measurement seed. Reopening the source still gave **−0.04966**, **5.185** and **6.957**.

![The original Lorenz settings and first coordinate over normalized time, before measurement noise or missing intervals are applied.](lorenz-source.jpg)

### Historical numerical comparison

We compiled the original `xml_list`, `init` and `next` methods for the four series, supplied their default parameters and the same sequence of uniform draws used by the browser, and applied the two corrected Thom initial-state assignments. We compared the first three outputs, midpoint and last output with an absolute tolerance of 10⁻⁸. Using the same innovations makes the comparison independent of the platform's implementation of C `rand()`. Chrome displayed these rounded values with source seed 23.

| Source | Time intervals | First value | Middle value | Last value |
| --- | ---: | ---: | ---: | ---: |
| Driven pendulum | 1,000 | −0.01126 | −3.465 | −4.701 |
| Thom map | 80 | 3.054 | 5.92 | 9.79 |
| Lorenz attractor | 1,000 | −0.04966 | 5.185 | 6.957 |
| Autoregressive time series | 300 | −0.03736 | 0.7396 | −2.491 |

**New realization** changed the pendulum curve. Re-entering its original seed reproduced the preview. An AR first-lag weight of 10 at the default length produced an inline message about growth and disabled acceptance. Discarding that draft returned to the existing Lorenz sample. The separate forecasting page opened with its usual 100 training steps and 15 test steps.

All 28 automated checks and the exact Python reference passed from the clean export. The checks include degree 100, zero-jump sources, all five autoregressive lags, interpolation between emitted values, repeatable gap targets and independence of source and measurement noise. This was a browser rehearsal. A student pilot remains open. [Source tests and C++ reference values](../../tests/source-generators.test.cjs) · [Historical equations](../architecture.md#historical-time-series)

## Measure once and try both splits

**30 November 2026.** Codex opened `index.html` in Google Chrome over localhost from a clean Git export of `252965ec42f53f4adf551afd81013767dbc9799d`. The exercise tests what a random split of a dense sample tells students about predicting in a whole interval. The unit of observation is one reading (x, y).

1. Accept the default two-wave source. Set **Missing data** to **None**, Gaussian standard deviation to 0.2 and **Observations** to 1,000. Open **Use a specific seed**, enter 23 and select **Generate with this seed**. The page shows the 1,000 measured points and offers to split them.
2. Apply **Random split** with 30% for testing. Select polynomial degree 7 and **Fit degree**. Reveal test results.
3. Keep the measurements. Select **Select an x-region**, enter −0.3 and 0.3, and apply the split. Fit degree 7 again. Reveal test results and inspect **Same model, two splits**.

| Test assignment | Training / test readings | Median distance in x to nearest training reading | Training MSE | Test MSE |
| --- | ---: | ---: | ---: | ---: |
| Random 30% | 700 / 300 | 0.000965 | 0.07468 | 0.07700 |
| x in [−0.3, 0.3] | 705 / 295 | 0.1622 | 0.05328 | 0.7017 |

Both scores compare predictions with measured responses. Each fit used only its own training subset. The regional test readings were typically farther from a training reading, and this fit had about nine times the held-out MSE. The data, model family and degree were identical across splits. The fitted coefficients depended on which readings were assigned to training.

### Reveal the source in a genuine gap

Repeat the two splits with **Three smaller gaps**, seed 23 and the other settings above. The plot marks all three unsampled intervals. On the random split, revealing just the source gave gap MSE 0.09698. Hiding it again and revealing just the test readings gave test MSE 0.05487. After switching to the regional holdout and refitting, the two reveals can be shown together.

![Three hatched gaps contain no readings. The test interval overlaps the middle gap. The revealed source and the degree-seven fit continue through all three gaps.](missing-data-gaps.jpg)

The 960 × 565 pixel capture shows the results panel with both reveals. The 727 training and 273 test readings give training MSE 0.05269 and measured test MSE 0.4436. Source MSE 0.07847 averages squared differences between the model and the clean source at 600 fixed positions across the three gaps. The two evaluation targets and their locations differ.

### Boundary and regression checks

- With **One large center gap** and the test region [−0.25, 0.25], all 1,000 readings went to training. The test result read “No readings to score”. Degree 7 still fitted, with training MSE 0.06643 and source MSE in the gap 0.2349. Holding out [−1, 1] instead left zero training readings and disabled fitting.
- Two successive **Generate data** clicks produced distinct seeds. A blank replay field also drew a seed. Entering 0 and 999999 worked, and entering 1000000 left the current sample intact. Applying either split preserved the displayed measurement seed. Regenerating cleared both previous fits and their comparison.
- Dragging the test region updated both numeric limits. Entering equal limits left the applied split intact. The original seed-23 worked example still reported 0.04095 training and 0.216 held-out MSE at degree 12. On its [0.58, 1] regional holdout, Chrome indicated a clipped fit and allowed the full y range.
- All 21 automated tests and the exact Python reference passed from the clean export. Numerical checks cover the missing intervals, replay, preservation of every measured point, nearest-training distances, empty test sets and independent scoring targets for all four fitted families. A classroom pilot remains open. [Missing-data checks](../../tests/missing-data.test.cjs) · [Exact reference](reference-experiment.md)

## Design and measure a source

**30 November 2026.** Codex walked through the curve-fitting page in Google Chrome on macOS 27.2.1. The trial used `index.html` served on localhost from a clean Git export of `5d528734113c79293aa35d8e59c39dbed0e4e2ac`. The target was to predict values of a source before sampling it and then take two measurements of that same source. A direct-from-disk launch and a student pilot remain to be checked.

### Reproduce the cubic experiment

In the current viewer, use **Missing data → None** and **Generate with this seed** for each measurement in this historical recipe, then apply the 30% random split. The ordinary **Generate data** button now selects a new seed.

1. Open the viewer and choose **Polynomial**. Set the degree to 1 and enter 1 for the constant and 2 for x. The preview of `1 + 2x` gives −1, 1 and 3 at x = −1, 0 and 1.
2. Increase the source degree to 3. In ascending powers enter **1, −2, 0, 3**. The displayed equation is `1 − 2x + 3x³`. Substitution gives 0, 1 and 2 at the same positions, as shown below. All three values were visible before generating any data.
3. Choose **Use this source**. The page shows the accepted curve and asks for sampling settings. Choose uniform sampling, 80 observations, seed 23, a random 30% test split and **None** for y noise. Select **Generate data**, choose a polynomial fit of degree 3, select **Fit degree** and reveal test results.
4. Change just the noise to **Gaussian** with standard deviation **0.5**. The pending-edits notice identifies the noise-free sample. Select **Generate data**, fit degree 3 again and reveal. Reopen **Edit source** to check its coefficients and the three preview values.

![The cubic source with its four editable coefficients, clean curve and three hand-checkable values before sampling.](source-editor.jpg)

The screenshot is cropped to the 1,390 × 705 pixel application area. Both measurements used the same 56 training and 24 held-out positions. Chrome displayed the following mean squared errors against the measured y responses. Each fit used the 56 training readings.

| Y noise | Training MSE | Held-out MSE |
| --- | ---: | ---: |
| None | 1.09 × 10⁻³² | 7.96 × 10⁻³³ |
| Gaussian, standard deviation 0.5 | 0.1879 | 0.4263 |

The noise-free errors are at rounding scale. The noisy fit used new response values while the analytic curve still gave 0, 1 and 2 at the three reference positions. Scoring a fitted curve against the clean source over a missing band belongs to the subsequent lesson. [Evaluation requirements](../requirements.md#missing-data-exercise)

### Other checks on this revision

- **Waves and step.** A single sine of frequency 1, amplitude 1 and phase 0 gave zero at x = 0, with endpoint magnitudes below 2.5 × 10⁻¹⁶. Adding waves with (frequency, amplitude, phase in degrees) of (2, 0.5, 90) and (3, 0.25, 180) gave 0.5 at all three reference positions. Clearing the wave count displayed a field error and disabled acceptance. Restoring it to 3 recovered the entries. The step preset gave −0.65, 0.65 and 0.65.
- **Edit and replace.** Discarding a changed coefficient preserved the noisy cubic’s scores. Reaccepting its existing coefficients also preserved them. Accepting the step source in its place returned to a clean curve and a new request for measurements.
- **Pending measurement settings.** On the noisy cubic a uniform sample with a right-edge holdout gave 61 training and 19 test observations. Switching to a center sampling gap and center holdout identified the old settings and suspended new fits. Generating the edited sample showed 80 training and 0 test. Fitting this last case with a clean-source recovery score remains on the roadmap.
- **Worked example.** Opening the original sweep and selecting degrees 12 and 7 reproduced the training and held-out scores in the comparison below.
- **Numerical checks.** All 16 tests passed with Node 24.22.3. They include compatibility with the earlier seeded samples, reconstruction of the preview from its parameters, small-amplitude fits and a degree-100 polynomial. The exact rational reference passed with Python 3.13.18. [Source checks](../../tests/source-editor.test.cjs) · [Hand-calculated reference](reference-experiment.md#first-coding-checkpoint)

## Browser model comparison

**30 November 2026.** A student can fit polynomial degrees on one seeded sample, reveal held-out errors and inspect the curve for a selected degree. The comparison should show a case in which a more complex fit lowers training error and raises held-out error.

**Tested app source.** `6764e3045aa1dc4a076fe547b3a2608186e53ac6`. Codex served a clean Git export of this revision on localhost and walked through the pages in Google Chrome on macOS 27.2.1, arm64. This is the runnable baseline before the source editor. An instructor-led student pilot is open.

### Repeat the student exercise

1. Open the curve-fitting page. The baseline revision opens this sweep immediately. In the source editor, choose **Open worked example**. Use Sine waves, Uniform x sampling, Gaussian noise with standard deviation 0.2, 80 observations, seed 23 and a random 30% test split. The sweep fits degrees 0 through 12. Expect 56 training observations and 24 held out, with only training results visible. [README instructions](../../README.md#open-the-viewer)
2. Select **Reveal test results** and open **Error table and fit selection**. Select degree 7. Check that the fit label and errors change to the chosen row. The following values were displayed in Chrome.

| Degree | Fitted parameters | Training MSE | Held-out MSE |
| ---: | ---: | ---: | ---: |
| 0, training mean | 1 | 0.3311 | 0.3383 |
| 7 | 8 | 0.05851 | 0.1015 |
| 12 | 13 | 0.04095 | 0.216 |

Degree 7 had the lowest held-out error in this sweep. Degree 12 fitted the training sample more closely. Both beat the training mean on these held-out readings. Choosing a degree after this reveal uses the sample for validation. A fresh test sample is needed to assess the chosen degree independently.

![The seeded degree-7 fit after revealing test data, with both error curves and the study settings visible.](browser-model-comparison.jpg)

The capture shows the log MSE view with the table collapsed, cropped to the 1,390 × 1,054 pixel application area. The degree field shows the sweep limit of 12 and the legend identifies the selected fit as degree 7.

### Companion checks

- **Forecast exercise.** Open **Time-series forecasting** with its default simulated ARMA(1,1) source, seed 23, φ = 0.8, θ = 0.5, shock standard deviation 1, 100 training steps and 15 test steps. The scores were hidden until reveal. Chrome displayed test MSEs of 12.92 for the training mean, 7.339 for the last observation, 2.795 for AR(1) and 5.298 for ARMA(1,1). All four forecast from the same cutoff.
- **Automated checks.** In the clean export, `node --test tests/*.test.cjs` passed all 11 tests with Node 24.22.3. They cover seeded sampling, train/test isolation, a controlled degree-100 fit, splines, trigonometric regression, trees, fixed-cutoff forecasts and CSV import. With Python 3.13.18, `python3 reference_experiment.py` passed the exact coefficient, prediction and error checks for both held-out samples. [Model tests](../../tests/) · [Hand-calculated results](reference-experiment.md#first-coding-checkpoint)

### Limits carried forward

This baseline offered three fixed source presets. The next milestone introduced source design before sampling and addressed unapplied controls beside old scores. The review also reproduced a clipped right-edge polynomial, disabled fitting when a center gap has zero test observations, and non-finite forecasts for seed `2463401483`. Their settings and acceptance checks are on the roadmap. Comparison with the original thesis coefficient rounding remains open. [Development roadmap](../../ROADMAP.md) · [Technical roadmap](../technical-roadmap.md)
