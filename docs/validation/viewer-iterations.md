# Browser trial log

Record the revision, settings, expected behavior, observed result and limits of a browser trial here. The [reference experiment](reference-experiment.md) contains the independent numerical fixtures.

## Browser model comparison

**30 November 2026.** A student can fit polynomial degrees on one seeded sample, reveal held-out errors and inspect the curve for a selected degree. The comparison should show a case in which a more complex fit lowers training error and raises held-out error.

**Tested app source.** `6764e3045aa1dc4a076fe547b3a2608186e53ac6`. Codex served a clean Git export of this revision on localhost and walked through the pages in Google Chrome on macOS 27.2.1, arm64. This is the runnable baseline before the source editor. An instructor-led student pilot is open.

### Repeat the student exercise

1. Open the curve-fitting page using the [README instructions](../../README.md#open-the-viewer). Use Sine waves, Uniform x sampling, Gaussian noise with standard deviation 0.2, 80 observations, seed 23 and a random 30% test split. The opening sweep fits degrees 0 through 12. Expect 56 training observations and 24 held out, with only training results visible.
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

The current page offers three fixed source presets. The next milestone lets a student design and accept a source before drawing any observations. The review also reproduced unapplied controls beside old scores, a clipped right-edge polynomial, disabled fitting when a center gap has zero test observations, and non-finite forecasts for seed `2463401483`. Their settings and acceptance checks are on the roadmap. Comparison with the original thesis coefficient rounding remains open. [Development roadmap](../../ROADMAP.md) · [Technical roadmap](../technical-roadmap.md)
