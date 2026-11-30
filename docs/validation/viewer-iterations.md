# Browser trial log

Record the revision, settings, expected behavior, observed result and limits of a browser trial here. The [reference experiment](reference-experiment.md) contains the independent numerical fixtures.

## Design and measure a source

**30 November 2026.** Codex walked through the curve-fitting page in Google Chrome on macOS 27.2.1. The trial used `index.html` served on localhost from a clean Git export of `5d528734113c79293aa35d8e59c39dbed0e4e2ac`. The target was to predict values of a source before sampling it and then take two measurements of that same source. A direct-from-disk launch and a student pilot remain to be checked.

### Reproduce the cubic experiment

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
