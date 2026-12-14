# Scientific journal

Record what an experiment shows about the data or the model. Give the inputs, observation, interpretation and limits. Follow-up investigations belong in the [technical roadmap](technical-roadmap.md). Decisions about the application belong in the [project journal](project-journal.md).

## What survives a fresh sample or a new forecast week?

Across 50 paired samples of the same two-wave signal, degree 12 had a smaller estimated bias at x = −0.25 than degree 3 (0.100 versus 0.809). At x = 0.95 its predictions varied more (standard deviation 1.019 versus 0.220). These comparisons concern different locations. Students can move the marker to compare both quantities at the same x. The 24 degree-12 curves that left the frame are included in both calculations. [Sample and model settings](validation/viewer-iterations.md#compare-bias-and-variance-on-fresh-samples)

For simulated campus power, ARMA(1,1) came closest in the first hour of week 5 and the last observation came closest in week 6. The average for the same hour and weekday won over both full weeks. An hour gives just one error. The longer scores share their early observations with the shorter scores, and adjacent training windows overlap by three weeks. These comparisons illustrate how rankings can change. They cannot establish a universal winner. [Forecast results](validation/viewer-iterations.md#forecast-an-hour-a-day-and-a-week)

## Which distance rule gives two recognizable opening components?

On the existing five-component sine and five-step sources, keep the four sensors, 256 sampling times and measurement seed 23 fixed. Compare the three offered gain rules at the same Gaussian standard deviation. The table gives signed Pearson correlations for the stronger match in each row of the reveal matrix.

| Distance rule | Gaussian σ | PC1 with step | PC2 with sine |
| --- | ---: | ---: | ---: |
| Inverse distance | 0.01 | +0.786 | +0.793 |
| Inverse square | 0.01 | +0.864 | +0.870 |
| Linear falloff | 0.01 | +0.901 | +0.905 |
| Linear falloff, noiseless control | 0 | +0.902 | +0.907 |

The previous inverse-distance opening at σ = 0.5 gave +0.698 and +0.479. In the new linear opening with σ = 0.01, both components still contain some of the other waveform. Across measurement seeds 1 through 50, all 100 intended absolute correlations lay between 0.8992 and 0.9086 and the largest cross-match was 0.4372. An independent NumPy singular value decomposition of each centered measurement matrix agreed with the viewer's absolute correlations to within 6 × 10⁻¹⁴. These trials vary the measurement noise on a fixed pair of sources. The following heartbeat experiment examines a different pair. [Student walkthrough](validation/viewer-iterations.md#match-the-opening-sine-and-step-before-adding-noise) · [Numerical regression check](../tests/source-separation.test.cjs)

## Would a three-dimensional sensor array separate the heartbeat and diaphragm better?

PCA receives one column per sensor. A source contributes a pattern of weights across those columns. If two patterns overlap, the direction of greatest variance can contain both sources. A mirror pair above and below a plane illustrates when depth matters. Every sensor in the plane is equidistant from the pair and gives them identical distance weights. An off-plane sensor can distinguish them. [Hyvärinen on the variance criterion and source recovery](https://www.cs.helsinki.fi/u/ahyvarin/papers/Hyva15Fest.pdf)

In a controlled simulation, S1 was the default heartbeat and S2 the default diaphragm. Both used source seed 23. Four sensors used inverse-distance weights, 256 readings over ten seconds and Gaussian noise with σ = 0.5 on measurement seed 23. For the three-dimensional comparison, the sources stayed in place and the four sensors moved to the vertices of a regular tetrahedron at the original radius. Each channel received exactly the same noise samples as in the ring trial. These are absolute Pearson correlations for the first two components.

| Sensor layout | PC1 with heartbeat | PC1 with diaphragm | PC2 with heartbeat | PC2 with diaphragm |
| --- | ---: | ---: | ---: | ---: |
| Ring | 0.471 | 0.742 | 0.460 | 0.291 |
| Tetrahedron | 0.482 | 0.699 | 0.318 | 0.195 |

The tetrahedral positions in channel order were (1,1,1), (1,−1,−1), (−1,1,−1) and (−1,−1,1), scaled by 1.25/√3. For this orientation the two strongest source matches both weakened. An independent NumPy singular value decomposition reproduced the viewer’s ring results for these settings. A separate noiseless planar trial with eight sensors, four sources (sine, step, heartbeat and diaphragm), 2,001 observations and inverse-square weights had four nonzero components, explaining 61.4%, 19.1%, 13.1% and 6.4% of the variance. [Sensor and PCA implementation](../web/separation-model.js)

For a classroom trial with recognizable sources, keep four sensors on the ring. Set heartbeat amplitude to 4, use the default diaphragm, and take 2,001 readings with inverse-square weights, Gaussian σ = 0.1 and seed 23. PC1 correlated +0.966 with the heartbeat and +0.229 with the diaphragm. PC2 correlated −0.247 with the heartbeat and +0.965 with the diaphragm. At 200 samples/s the rapid oscillations under the muscle envelope are also easier to inspect. Students can change the distance rule on the same draw and predict how the matrix will change. [Try the classroom settings](../README.md#try-heartbeat-and-muscle-activity)

## Why can a close curve fit still have a large test error?

On measurement seed 23, a degree-7 polynomial predicted −0.126 at x = −0.9545 after the four most extreme training responses were excluded. The simulated instrument recorded 109.705 at that held-out position. Its squared error accounts for 98.87% of the total squared error on the 30 test readings. The same fitted curve had MSE 0.1506 at 600 positions on the clean signal.

Using all 70 training readings, the same degree had whole-curve MSE 1.463 and test MSE 421.2. Filtering brought test MSE to 406.7. The test set and clean grid support a paired comparison. The displayed training errors use 70 and 66 readings respectively. How often filtering helps on another draw remains an empirical question. [Settings and paired results](validation/viewer-iterations.md#compare-a-filtered-fit-and-replay-its-settings) · [Repeated-draw investigation](technical-roadmap.md#does-filtering-improve-recovery-on-fresh-draws)

## Does the degree with the best test error also recover the gap best?

On the degree-five polynomial source with 100 Gaussian-noisy readings (σ = 0.2, seed 23), hiding the middle ten readings leaves 63 training and 27 test readings after the random split. Across degrees 0–20, degree 20 minimizes the training error, degree 7 minimizes test error and degree 9 minimizes clean-source MSE inside the gap. The test target contains measurement noise and lies outside the mask. The gap target samples the clean signal only inside the mask. Students can repeat the draw or move the mask to see how those choices change the rankings. [Settings and comparison](validation/viewer-iterations.md#recover-the-original-curve-before-reconstructing-gaps)

## What changed when more sensors measured the same bursts?

On measurement seed 23, PC1’s correlation with the synthetic diaphragm source increased from +0.514 to +0.596 to +0.655 as the array grew from two to four to six sensors. PC2’s heartbeat correlation increased from +0.436 to +0.522 to +0.585. The experiment used 2,001 readings, linear distance weights and independent Gaussian noise with σ = 0.5. The same two physical locations supplied identical readings throughout. To investigate generalization, repeat the comparison on fresh measurement seeds and then on different source realizations. Match absolute correlations when a component changes sign. [Settings and results](validation/viewer-iterations.md#comparing-sensor-counts-on-pulse-and-burst-sources)

## When does a high-variance component mix two sources?

**2 December 2026, worked example.** Take four synchronous readings from each of two centered sources, `s1 = [1, 1, -1, -1]` and `s2 = [1, -1, 1, -1]`. They have equal variance and zero correlation. Form two noiseless sensors, `x1 = s1 + 0.5 s2` and `x2 = 0.5 s1 + s2`. Compute PCA on the two sensor columns.

The first component follows their sum and explains 90% of the sensor variance. Its absolute Pearson correlation with **each** source is 1/√2, approximately 0.707. The second follows their difference and explains 10%. Thus a student can identify the highest-variance component correctly and still find both sources in it. Reversing the sign of a component reverses its signed correlations while preserving its explained variance and event timing. The browser solver reproduces these values. In the original noiseless four-sensor trial, the leading component explained 85.61% and correlated +0.604 with the sine source and +0.790 with the staircase in its displayed orientation. Students can investigate the same question by selecting a different sensor geometry or distance rule. [Numerical test](../tests/source-separation.test.cjs) · [Browser trial](validation/viewer-iterations.md#source-separation-on-a-sensor-ring)

## 1 December 2026 — What changes when the test count is fixed?

On the 300-reading two-wave sine draw with 75 readings masked, each split used 68 test readings. A degree-seven polynomial gave test MSE 1.197 for one central region, 0.174 for three regions, 0.068 for ten regions and 0.074 for randomly scattered readings. The central region placed the typical test reading furthest from a training neighbor. The ten-region result also shows why the ordering of errors on one draw deserves testing on fresh draws. [Reproducible comparison](validation/viewer-iterations.md#compare-equal-count-masks-and-holdouts)

## 30 November 2026 — What is 25% of a sample with a gap?

On the 300-reading pendulum draw, removing the center quarter of the x range masked 71 readings. Choosing that same quarter as the test band held out 0 of the 229 available readings. Sizing the band to a quarter of the available readings held out 57 and required 44.85% of x near the same midpoint. The width describes a physical interval. The test percentage counts the observed locations still available inside it. The two percentages depend differently on the mask and the realized sampling positions. [Seeded trial](validation/viewer-iterations.md#apply-different-gaps-to-one-measurement-draw)

## 30 November 2026 — Measuring a single Lorenz trajectory

A degree-seven polynomial fitted to 210 readings of the Lorenz source gave MSE 10.63 on 90 held-out readings and 23.66 against the realized trajectory inside three unmeasured intervals. The random split samples the observed part of the domain. The gap score samples different positions and uses the trajectory before measurement error. Both the positions and the kind of target change between the scores, so the difference alone cannot establish the effect of measurement noise. Repeating the measurement preserves the path selected by source seed 23. [Settings and results](validation/viewer-iterations.md#recreate-a-source-and-measure-its-trajectory)

## 30 November 2026 — What is the error of the true source?

**Question.** If a model reproduced the source exactly, what would its score be on the default 24 held-out observations?

**Observation.** With seed 23, the sine preset and Gaussian noise of standard deviation 0.2, using the exact source as the prediction gave a mean squared error of **0.0619984** against the measured responses. With zero noise on the same x positions, the result was **0**. The source curve has zero error against itself at all these positions. To repeat the calculation, run it from the development repository at the revision recorded in the [browser milestone](validation/viewer-iterations.md#browser-model-comparison).

```sh
node - <<'JS'
const { generate, sourceValue } = require('./web/model.js').createModel();
const settings = {
  source: 'sine', coverage: 'uniform', count: 80, seed: 23,
  noise: 'gaussian', split: 'random', fraction: 30,
};
for (const scale of [0.2, 0]) {
  const { test } = generate({ ...settings, scale });
  const squaredErrors = test.map(([x, y]) => (sourceValue(x, settings.source) - y) ** 2);
  const mse = squaredErrors.reduce((sum, value) => sum + value, 0) / test.length;
  console.log(scale, test.length, mse);
}
JS
```

**Interpretation.** A hidden sensor reading includes its particular noise draw. A clean-source score asks how well a reconstruction recovered the signal. The observed 0.0619984 describes this finite sample. A band that was never sampled can still support the clean-source comparison in a simulation. A score against hidden measurements requires actual readings.

## 30 November 2026 — How close is a held-out reading to the training set?

On one 1,000-reading sine sample, held-out positions from a random 30% split had median distance 0.000965 to the nearest training point. Holding out [−0.3, 0.3] instead left 295 test readings and increased that distance to 0.1622. The same degree-seven model specification gave test MSE 0.0770 and 0.7017 respectively. The random split tested predictions within dense coverage. The regional split tested predictions across a contiguous interval. Which split is informative depends on where the student expects to predict. [Settings and measured scores](validation/viewer-iterations.md#measure-once-and-try-both-splits)
