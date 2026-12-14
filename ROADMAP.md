# Signals & Models roadmap

## Match the sources in the opening recording

Students can compute PCA on the opening four-sensor recording, identify the staircase in PC1 and the sine in PC2, then repeat the comparison with stronger sensor noise. They can inspect the measured points before revealing the clean mixture. The same viewer opens the curve and missing-data exercises ready for a first comparison, retains the shared-settings exercise and includes the six illustrated story choices for class discussion. [Opening PCA trial and screenshot](docs/validation/viewer-iterations.md#match-the-opening-sine-and-step-before-adding-noise) · [First curve comparison](docs/validation/viewer-iterations.md#start-with-one-comparison-and-repeat-a-draw) · [Story choices](#story-choices-for-the-classroom)

The next student trial is to predict the matches from the traces before revealing the matrix and explain which match weakens when sensor noise increases. The next source-separation development milestone is to mark detected muscle-burst onsets on a selected trace and compare them with the simulator’s event times. [Planned detector exercise](#later-smoothing-and-event-detection)

## Story choices for the classroom

Ask students to choose one illustrated problem for each proposed label, **Fit a curve**, **Fill the gaps** and **Untangle signals**. The ball appears twice so the class can compare recovering a complete flight and estimating its hidden peak using the same recording. For the chest and head stories, ask students to identify the sensors and the signals they expect to find before running PCA. [Illustrated selection and feedback sheet](classroom/story-selection.docx)

After feedback, tune the chosen examples and add labeled picture buttons on the right of each exercise. Each button should load editable settings and a repeatable sample with physical axes, a sensor and one question. Keep the two reveals independent. Check the names and pictures with students before choosing the defaults. [Starting settings for each story](docs/technical-roadmap.md#tuning-the-illustrated-story-presets)

## Shared curve experiments and outlier handling

**Browser milestone, 2 December 2026.** A student can open a saved curve experiment, predict what will happen when extreme observations are displayed or excluded from training, then share the selected fit with another student. The reference draw and its offline replay are recorded with the classroom ZIP. [Student exercise](README.md#replay-a-shared-fit) · [Tested revision and scores](docs/validation/viewer-iterations.md#compare-a-filtered-fit-and-replay-its-settings)

**Next classroom milestone.** Have pairs exchange settings, reproduce one another’s fit and name the readings used for each score. Each pair then repeats the filtered and unfiltered fit on a fresh draw and reports whether its first conclusion holds. Estimating unknown sine frequencies remains a separate development milestone. [Repeated-draw investigation](docs/technical-roadmap.md#does-filtering-improve-recovery-on-fresh-draws) · [Frequency estimation](docs/technical-roadmap.md#how-can-students-estimate-sinusoidal-frequencies)

## Model selection before gap filling

**Classroom milestone, 3 December 2026.** On either curve tab, students can predict where the hidden readings or source will appear and reveal them on the original axes. The reference cases are an extreme test reading and a peak entirely inside the gap. Next, have students choose a degree before the reveal and repeat the choice on fresh measurements to see whether it holds. [Settings, screenshots and expected results](docs/validation/viewer-iterations.md#reveal-test-readings-and-the-source-on-the-same-axes) · [Repeated-draw exercise](#classroom-trial-with-one-experiment-and-many-draws)

The first exercise asks students to design a signal, measure it, fit competing models to training readings and predict which one will do best on new measurements. They can reveal held-out measurements and the full clean source independently. **Gap filling** follows with the same controls and a separate masking stage. The clean curve disappears after measurement in both exercises. [Model selection](index.html) · [Gap filling](missing-data.html) · [Student instructions](README.md#open-the-viewer) · [Seeded results and screenshots](docs/validation/viewer-iterations.md#recover-the-original-curve-before-reconstructing-gaps)

Students choose a model with both scores hidden, then explain any change of rank when the test and clean-source scores are revealed. The current trigonometric family uses a specified period.

The Training–test split panel introduces cross-validation with a runnable notebook. Students start with a single validation group, then give each of five groups a turn. In the 100-reading exercise, each round uses 56 readings for fitting and 14 for validation. Students select a degree by mean validation MSE, refit it on 70 readings and reveal the 30 final test readings. A future browser **Five-fold cross-validation** option could show mean validation MSE in the complexity graph. For Gap filling, explore contiguous validation blocks that mimic the stretches students need to reconstruct. [Five-fold notebook](classroom/five-fold-model-selection.ipynb) · [Scikit-learn guide to cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html)

## Source separation

### Signal browsing milestone

Students can select a source or sensor on the ring, see its waveform in the main preview and browse the remaining signals below it. They can fold the settings panels and compare traces while keeping the recording and PCA result in view. In the six-sensor example, students can ask why PC1 correlates with both the sine and the staircase. The next development milestone is onset detection on a selected trace. [Reproducible trial and screenshot](docs/validation/viewer-iterations.md#browsing-sources-and-sensors-on-one-recording) · [Planned detector exercise](#later-smoothing-and-event-detection)

### PCA setup milestone

The **Source separation** tab opens with a five-frequency sine wave, a five-step function and four sensors. Inspect a sensor’s measured points and predict which shape will be easiest to recognize before revealing its clean mixture. **Compute principal components** ranks the new traces by variance. **Reveal sources** puts the originals on the same time axis and displays a signed, color-coded correlation for each pairing. The ring supports one to four sources, up to three sensors per source, linear or inverse-distance falloff (1/d or 1/d²), and independent sensor noise. The opening comparison uses linear falloff and Gaussian noise with standard deviation 0.01. [Open the exercise](source-separation.html) · [Student instructions](README.md#source-separation)

With one varying noiseless source, PC1 explains 100% of the variance. In the current noisy two-source opening example, PC1 explains 62.76% and correlates with both the sine wave and the staircase. A separate four-reading calculation gives exact 90%/10% shares and checks the PCA implementation. [Current exercise](README.md#source-separation) · [Original noiseless trial](docs/validation/viewer-iterations.md#source-separation-on-a-sensor-ring) · [Analytical example](docs/scientific-journal.md#when-does-a-high-variance-component-mix-two-sources)

### Pulse and burst sources

The **Pulse** family includes a heartbeat with an editable QRS width and an asymmetric eye blink with adjustable pairing probability. The **Burst** family includes diaphragm-like muscle activity and a regular vibration under the same activation envelope. Students can change rate, amplitude, active-to-quiet balance and timing variation, then preview one to 30 complete events on the same seed or inspect the ten seconds sampled by the sensors. The diaphragm preset starts at 15 bursts/min, 40% active time and ±10% variation in active and quiet durations. [Try the exercise](README.md#try-heartbeat-and-muscle-activity) · [Sensor comparison and waveform previews](docs/validation/viewer-iterations.md#comparing-sensor-counts-on-pulse-and-burst-sources) · [Model references](docs/technical-roadmap.md#which-pulse-and-burst-models-should-we-use)

For a classroom trial, ask students to identify the heartbeat and the start of a muscle burst from the waveforms. Have them test recovery with two, four and six sensors on the same seed. The next development milestone is to let them mark onsets and evaluate a detector.

### Later smoothing and event detection

Let students choose a sensor trace or a component score, rectify it, smooth it over a window expressed in milliseconds, inspect its slope and apply a threshold. Save the predicted burst onsets before revealing the simulator's event times. On a fresh recording, compare missed bursts, false alarms per minute of quiet time and the timing error for each matched onset.

## Compare forecast horizons

**Classroom milestone, 14 December 2026.** [Time-series forecasting](forecast.html) opens on simulated campus power demand. Students choose a forecast before revealing the next hour, day and week. The next Monday gives them another chance to test their choice. The AR and ARMA simulation and local CSV import remain available. [Classroom check](docs/validation/viewer-iterations.md#forecast-an-hour-a-day-and-a-week)

**Next forecasting milestone.** Compare a full day predicted at midnight with an updated forecast after each hourly reading. Use identical target hours and record which observations were available at each prediction. [Investigation](docs/technical-roadmap.md#earlier-questions-about-extrapolation)

## Classroom trial with one experiment and many draws

**Classroom milestone, 14 December 2026.** The **Bias and variance** exercise compares two polynomial degrees on repeated measurements of one signal. Ask students to predict which fit will vary more before displaying 50 paired samples. Then ask why the degree whose mean comes closest at the trough also varies more at the right edge. [Student exercise](README.md#bias-and-variance) · [Numerical checks and screenshot](docs/validation/viewer-iterations.md#compare-bias-and-variance-on-fresh-samples)

The browser and a Jupyter notebook now share one reproducible experiment. Students compare degrees 7 and 12 on the same held-out measurements, reproduce both errors in Python, and repeat the comparison on 50 fresh datasets. A reading copy with executed cells and plots supports classroom discussion in Chrome. [Classroom kit](README.md#classroom-exercise) · [Trial results](docs/validation/viewer-iterations.md#one-sample-and-50-fresh-draws)

**Classroom milestone, 3 December 2026.** Students can export their own experiment from Model selection or Gap filling and run it in Jupyter. Students can reproduce a polynomial fit to a sine, step or polynomial source, then test whether the same degree wins on ten fresh draws. The classroom question is which settings or Python cells they can change and explain after reproducing the first result. Further source and fit families each need a browser–Python reference case. [Try the export](README.md#take-your-own-experiment-into-python) · [Notebook scope and checks](docs/technical-roadmap.md#how-could-students-export-their-current-experiment-to-python)

Use the trial to find out which controls students can connect to Python and which cell they want to edit. The longer-term design is for a visual control to produce an editable Python cell and for the plot to use that cell's output. A possible first implementation is the missing-data or interpolation step. Check that the exported cell runs independently in Jupyter and that a change to the gap preserves the measurement draw. A decision about running a Python kernel inside the viewer can follow that trial.

## Compare missing-data patterns on one measurement draw

The workflow is **Source → Measurements → Missing data → Training–test split → Model**. Students can hold the amount of missing data fixed while moving the gaps, then compare random, single-region and multiple-region holdouts on the remaining readings. Each mask hides the same chosen percentage of the original draw, initially 10%. For holdouts, the denominator is the available sample. Students can size a hand-selected region by share of readings or share of x. [Student instructions](README.md#open-the-viewer)

The 1 December classroom release used a 10% center gap and a separate **Continue to split** step. Today **Apply changes** in Missing data applies the mask and selected holdout and opens Model. Students can revisit **Training–test split** to choose a different holdout on the same measurements. [Original center-gap trial](docs/validation/viewer-iterations.md#from-a-center-gap-to-a-held-out-prediction) · [Four-family scores](docs/validation/viewer-iterations.md#sweeping-four-model-families-to-20)

### Compare models and reconstruct gaps

The Gap filling exercise now lets students compare predictions on noisy held-out readings with recovery of the clean source inside a gap. Its comparison controls also serve the introductory Model selection exercise.

Students compare an entire family with one action and select a fit on the graph or in the table. The chart supports three zoom levels and separate top-five rankings for test and clean-source MSE. The selected fit shows its complexity, sample counts, scores and reveal buttons together. **Linear interpolation** adds an unsmoothed baseline and a sweep over ten box widths or Gaussian σ values, with either order of smoothing and interpolation. A panel with a draft keeps its last applied summary and can be reopened to apply or discard edits. [Interpolation methods](docs/technical-roadmap.md#how-should-smoothing-and-linear-interpolation-work-together) · [Panel behavior](docs/requirements.md#panel-editing-behavior)

The classroom check is to pick a model while the test scores are hidden, reveal each ranking, and explain why the same model can occupy different places in the two lists. A later selection exercise will reserve independent final readings before students compare candidate models. [Acceptance criteria](docs/requirements.md#curve-fitting-comparison)

## Source generators from the thesis viewer

Students can draw several polynomials of the same degree, several sums with the same number of frequencies, or several staircases with the same number of jumps. Every parameter is editable. The source menu also offers the driven pendulum, Thom map, Lorenz attractor and five-lag autoregression from the original C++. Each produces a trajectory that can be measured repeatedly. [Seeded examples and browser trial](docs/validation/viewer-iterations.md#recreate-a-source-and-measure-its-trajectory)

## Missing regions and split comparison milestone

This earlier milestone introduced separate measurement and splitting actions, a fresh seed for every draw and independent test and source reveals. At that revision the generator skipped gaps while drawing points. [Historical two-split experiment](docs/validation/viewer-iterations.md#measure-once-and-try-both-splits)

## Source design and preview milestone

Students can now design a sum of sine waves or a polynomial, preview it on its own and accept it before taking measurements. The step preset is also available. In the Chrome trial on 30 November 2026, the cubic `1 − 2x + 3x³` had preview values 0, 1 and 2 at x = −1, 0 and 1. Changing the noise and resampling kept those values fixed. [Repeat the exercise](docs/validation/viewer-iterations.md#design-and-measure-a-source)

## Browser model comparison milestone

The earlier Chrome trial verified a sweep of degrees 0 through 12. Students can reopen it with **Load notebook experiment**. On seed 23, degree 7 has a lower held-out error than degree 12. [Reproduce the comparison](docs/validation/viewer-iterations.md#browser-model-comparison)

Use the playbooks to record changes between checkpoints and review the evidence when a capability is ready. [Commit playbook](docs/commit-playbook.md) · [Milestone playbook](docs/milestone-playbook.md)

## Complete the missing-data lesson

After feature engineering and the introduction to missing values in pandas, students will first reconstruct missing readings inside an observed range. Forecasting beyond the observed range comes later.

1. **Measure the accepted source and apply a mask.** A seed reproduces the complete draw. The same readings can be masked at the edges, in the center or across several intervals. Future location-error experiments need separate true and recorded x positions.
2. **Hold out available readings.** Students can change the split for the same masked sample, compare both versions of a fit and reveal clean-source recovery inside the gaps. A test region wholly inside a gap permits a training fit and displays “No readings to score” for measured test error.
3. **Fit and choose a model.** Start by joining consecutive training readings across the observed range. Compare the raw and smoothed curves inside an interior gap. Include the training mean as a baseline. Compare a family's complexity levels on the same training and validation observations and select an individual fit from the comparison. Plot both errors. Let the instructor hide the source during fitting. Students can use the validation results to revise their choice, then commit to one model before the final reveal.
4. **Evaluate the chosen model.** For prediction of missing readings, compare it with untouched noisy measurements in the target region, reserved in advance or drawn independently from the same source. For recovery of the simulated curve, compare it with the clean source on a fixed, evenly spaced grid throughout that region, including unsampled locations. Label the two mean squared errors separately. Let students inspect one prediction, its target and its signed residual. On real data, an instructor can mask known readings to evaluate a reconstruction.

**Classroom check.** With noise-free readings, predicting the exact source gives zero error against both targets at matching x positions. With y noise, the exact source still has zero recovery error and can have a positive error against hidden readings. Ask students which score answers the question they set out to investigate.

## Browser issues found in review

- **Pending edits and empty holdouts.** Measurement and split edits identify what produced the displayed graph. The Chrome trial also verified a fit with all 1,000 readings in training and zero readings in the test interval. [Trial record](docs/validation/viewer-iterations.md#measure-once-and-try-both-splits)
- **Off-scale predictions.** Red segments along the top or bottom frame now show where the fitted curve leaves the visible y range. **Include full fit in y range** shows the entire curve. [Observation plot controls](README.md#open-the-viewer)
- **Forecast seed repaired.** Seed `2463401483` exposed a zero input to the logarithm in the Gaussian generator. The simulated series and all four baseline scores now stay finite and reproducible. [Regression tests](tests/forecast-lesson.test.cjs)

## Thesis restoration and follow-up exercises

The browser prototype already fits four curve families and forecasts from a fixed time cutoff. The following work preserves the original experiments and develops the later classroom comparisons.

1. **Establish a reference experiment.** Look for the original training and test coordinates used in slides 9–15. If recovered, compare the reference results to the reported errors at their printed precision. Otherwise freeze a reproducible replacement dataset and label it as a reconstruction. Record inputs, fitting and rounding settings, test predictions, and error measures. Select a source-buildable arithmetic library after checking numerical agreement. To close this milestone, generate a seeded experiment, fit the candidate degrees, save and reopen the project, and reproduce its samples and training/test MSE table without a browser.
2. **Complete the slides’ overfitting exercise in the browser.** Include the training-mean baseline in the error table and let students inspect a held-out prediction and its residual. Connect source selection, x sampling, y measurement noise, independent draws and random or x-band splits, and single polynomial fits. Plot both error curves for a sweep of consecutive degrees on the same split. Include the slide exercise as a preset. Verify that students can also construct an experiment starting from a source of their choice. Ship a static build for a teaching trial. Run the [classroom release checks](docs/requirements.md#proposed-requirements-for-the-first-classroom-release), including an edit from the plot and cancellation of a running fit.
3. **Pilot with the instructor and students.** Ask students to justify their choice using training and validation errors before the final reveal, then explain how their model performed on the held-out observations. Record aggregate findings and fix the issues that interfere with the lesson.
4. **Restore model selection.** Use the manual’s sine-wave exercise to compare cross-validation, two-part minimum description length and mixture minimum description length on the same sample. Prioritize further editor and file-format features by the exercises that need them.
5. **Compare model families.** Fit each family on the same training observations and evaluate it on the same held-out observations. Show fitted curves and training and test MSE. Label complexity in terms of the quantity varied for each family.
   - **Cubic regression splines first.** Keep the spline degree fixed and vary the number of knots. Compare splines and polynomials on one seeded noisy sine sample using a random split, a held-out center band, and a held-out edge. State the spline’s boundary and extrapolation rules. Ask students which family they expect to predict best for each split, then check their predictions.
   - **Trigonometric regression.** The current model fits harmonics of a supplied period. Compare a suitable period and a deliberately mismatched period on the same sine sample. A possible follow-up would estimate the frequencies of a sum of sinusoids from the training readings and compare models with different numbers of components. [Frequency estimation and classroom example](docs/technical-roadmap.md#how-can-students-estimate-sinusoidal-frequencies)
   - **Regression trees next.** Fit piecewise constant predictions and vary the maximum number of leaves. Use the step and sine sources to compare how added splits affect training and test error.
6. **Compare forecasting once with updating after each reading.** Students can now forecast a full block from one cutoff with AR(1), ARMA(1,1), simple baselines and seasonal rules. Next, compare a full day forecast at midnight with 24 one-hour forecasts that each use the latest reading. Score the same 24 outcomes and explain what each model knew. Use the prepared Tétouan hourly electricity series in class. Keep the extract, source, license and preparation notes in the course area. [Time-series evaluation](https://otexts.com/fpp3/tscv.html)

The review's independent high-precision spot checks agreed with noisy polynomial fits through degree 100. To establish fidelity to the thesis, still compare degrees 6, 17, 43 and 100 with the original per-coefficient rounding during back-substitution. The choice of arithmetic library for the restoration, numerical tolerances, classroom timing target and delivery date are open. [Reference exercise](docs/validation/reference-experiment.md)
