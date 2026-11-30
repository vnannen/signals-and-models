# Reference experiment

## First exercise by hand

Use training points (−1, 3), (0, 0), (1, 3). Reserve (−2, 12) and (2, 12) for testing. Before calculating, predict how a constant and a quadratic will compare on the two samples. Fit each using training points alone.

The least-squares constant is the mean, 2. Its training mean squared error is (1 + 4 + 1) / 3 = 2. Its test error is 100. The quadratic 3x² has zero error on both samples. This is a control where increasing degree helps on both samples. The runnable reference reproduces these hand-calculated values exactly.

## First coding checkpoint

Run `python3 reference_experiment.py` from the development repository. The reference uses Python's standard-library fractions to solve the normal equations exactly for this fixture. Prediction uses Horner's method and the error calculation squares residuals directly.

| Degree | Training MSE | Test MSE for held-out y = 12 | Test MSE for held-out y = 2 |
| --- | ---: | ---: | ---: |
| 0 | 2 | 100 | 0 |
| 1 | 2 | 100 | 0 |
| 2 | 0 | 0 | 100 |

The command checks both runs against exact coefficients, held-out predictions, and errors. The historical degree-100 results and MAPM rounding comparison remain open.

## Historical classroom case

Use slides 9–15 as the published baseline. Establish provenance of the 300 training points and 3,000 test points, or freeze a labeled reconstruction. Record dataset identity, degree, working precision, per-coefficient rounding settings, and independent reference implementation. Before comparing implementations, record expected predictions, training and test errors, tolerances and their rationale.

Fit degrees 6, 17, 43 and 100 on the same training data. Compare predictions at selected inputs and mean squared errors against the independent reference. If the historical coordinates are available, also compare to the slides at the precision shown. Record the revision, actual differences, device, time for degree 100 and the resulting decision.

The historical comparison is pending. The first browser milestone verified a seeded classroom exercise and the hand calculation. [Milestone evidence](viewer-iterations.md#browser-model-comparison)

## Rounding check before choosing a solver

Use the same fixed sample, degree and working precision for two fits with limited coefficient precision. In the historical method, round each coefficient as it is obtained, then use it to calculate the remaining coefficients. In the comparison method, round the completed coefficient vector. Choose a case with nonzero off-diagonal terms and coefficients that actually change on rounding. Record the coefficient vectors and both sample errors. Section 3.4 of the printed manual reports a substantial advantage for early rounding in its experiments. Its magnitude is an observation to investigate.

## First prototype acceptance checks

- **Sample generation.** Use a deterministic sine source and zero measurement noise. Compare each y with the source evaluated at its sampled x under the documented sampling convention. Keep x settings and seed fixed when changing only the noise scale. Verify the x positions stay fixed and the noisy y values reproduce on a repeat run.
- **Training and test isolation.** In the hand exercise, replace the held-out points with (−2, 2) and (2, 2). The same constant and quadratic must retain their coefficients and training errors. Their new test MSEs are 0 and 100 respectively.
- **Save and reopen.** Open the saved generated experiment in a fresh process, verify the source settings, realized coordinates, sample roles, degrees and precision settings, and recompute both errors for each candidate. Compare with the pre-save table using the same numerical tolerances.

## Classroom evidence for the modeling outcome

Use the hand exercise to check a visible prediction. At x = 2 the constant baseline predicts 2, the observation is 12, and the signed residual is +10. Its squared contribution is 100. The quadratic predicts 12 and contributes 0. Confirm that the values displayed in the point inspection and error table agree.

In a generated experiment, ask a student to name the prediction task, choose a degree before revealing test responses, and explain the result against the baseline using one point on the plot and the test MSEs. Repeat with training x positions concentrated near the center and a test sample covering the full range. Ask where the data support the conclusion. If a student revises their model after seeing test results, draw a fresh independent test sample to evaluate that revised choice.

## Coverage, splits and complexity curves

- Configure a sampling gap and verify that the generated dataset contains no observations in it. Separately, generate observations across the domain and reserve an interior band for testing. Verify that its observed points remain available for scoring and every observation belongs to exactly one role. Repeat with a band at the edge of the sampled range.
- Partition 100 fixed observations with a seeded 20% test split. Check for 20 held-out and 80 training observations, disjoint membership, and identical membership when repeating the split with the same seed.
- Sweep degrees 0 through 2 on the hand exercise. At parameter counts 1, 2 and 3, the expected training MSEs are 2, 2 and 0. The expected test MSEs are 100, 100 and 0. Verify that each plotted pair agrees with a single fit of that degree on the same split.

## Browser prototype checks

Run `node --test tests/browser-model.test.cjs`. The browser calculation reproduces the small fixture's errors within absolute error 1e-12. Its fixed-point elimination can produce tiny residuals where the exact rational reference gives zero. The test also checks seeded assignment and a degree-100 fit to a known cubic with exactly representable inputs. The cubic checks high-degree arithmetic on a controlled case. The comparison with the historical MAPM results is pending.

In Chrome over localhost, the default sweep showed 56 training and 24 test points. Revealing the test results showed degree-12 training MSE 0.04095 and test MSE 0.216. Changing to the center-band split and fitting degree 12 showed 70 training and 10 test points, training MSE 0.03936 and test MSE 3.35. The high test error makes the held-out band a concrete example of predicting across a gap in training coverage.
