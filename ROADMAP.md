# Signals & Models roadmap

## Source separation

### Signal browsing milestone

Students can select a source or sensor on the ring, see its waveform in the main preview and browse the remaining signals below it. They can fold the settings panels and compare traces while keeping the recording and PCA result in view. In the six-sensor example, students can ask why PC1 correlates with both the sine and the staircase. The next development milestone is onset detection on a selected trace. [Reproducible trial and screenshot](docs/validation/viewer-iterations.md#browsing-sources-and-sensors-on-one-recording) · [Planned detector exercise](#later-smoothing-and-event-detection)

### PCA setup milestone

The **Source separation** tab opens with a five-frequency sine wave, a five-step function and four sensors. Select a sensor and predict which shape will be easiest to recognize. **Compute principal components** ranks the new traces by variance. **Reveal sources** puts the originals on the same time axis and displays a signed correlation for each pairing. The ring supports one to four sources, up to three sensors per source, linear or inverse-distance falloff (1/d or 1/d²), and independent sensor noise. The opening Gaussian standard deviation is 0.5. [Open the exercise](source-separation.html) · [Student instructions](README.md#source-separation)

With one varying noiseless source, PC1 explains 100% of the variance. In the current noisy two-source opening example, PC1 explains 62.76% and correlates with both the sine wave and the staircase. A separate four-reading calculation gives exact 90%/10% shares and checks the PCA implementation. [Current exercise](README.md#source-separation) · [Original noiseless trial](docs/validation/viewer-iterations.md#source-separation-on-a-sensor-ring) · [Analytical example](docs/scientific-journal.md#when-does-a-high-variance-component-mix-two-sources)

### Pulse and burst sources

The **Pulse** family includes a heartbeat with an editable QRS width and an asymmetric eye blink with adjustable pairing probability. The **Burst** family includes diaphragm-like muscle activity and a regular vibration under the same activation envelope. Students can change rate, amplitude, active-to-quiet balance and timing variation, then inspect one event or three on the same recording. The diaphragm preset starts at 15 bursts/min, 40% active time and ±10% variation in active and quiet durations. [Try the exercise](README.md#try-heartbeat-and-muscle-activity) · [Sensor comparison and waveform previews](docs/validation/viewer-iterations.md#comparing-sensor-counts-on-pulse-and-burst-sources) · [Model references](docs/technical-roadmap.md#which-pulse-and-burst-models-should-we-use)

For a classroom trial, ask students to identify the heartbeat and the start of a muscle burst from the waveforms. Have them test recovery with two, four and six sensors on the same seed. The next development milestone is to let them mark onsets and evaluate a detector.

### Later smoothing and event detection

Let students choose a sensor trace or a component score, rectify it, smooth it over a window expressed in milliseconds, inspect its slope and apply a threshold. Save the predicted burst onsets before revealing the simulator's event times. On a fresh recording, compare missed bursts, false alarms per minute of quiet time and the timing error for each matched onset.

## Classroom trial with one experiment and many draws

The browser and a Jupyter notebook now share one reproducible experiment. Students compare degrees 7 and 12 on the same held-out measurements, reproduce both errors in Python, and repeat the comparison on 50 fresh datasets. A reading copy with executed cells and plots supports classroom discussion in Chrome. [Classroom kit](README.md#classroom-exercise) · [Trial results](docs/validation/viewer-iterations.md#one-sample-and-50-fresh-draws)

Use the trial to find out which controls students can connect to Python and which cell they want to edit. The longer-term design is for a visual control to produce an editable Python cell and for the plot to use that cell's output. A possible first implementation is the missing-data or interpolation step. Check that the exported cell runs independently in Jupyter and that a change to the gap preserves the measurement draw. A decision about running a Python kernel inside the viewer can follow that trial.

## Compare missing-data patterns on one measurement draw

The workflow is **Source → Measurement → Missing data → Split → Model**. Students can hold the amount of missing data fixed while moving the gaps, then compare random, single-region and multiple-region holdouts on the remaining readings. Each mask hides the same chosen percentage of the original draw, initially 10%. For holdouts, the denominator is the available sample. Students can size a hand-selected region by share of readings or share of x. [Student instructions](README.md#open-the-viewer)

The published classroom viewer starts with a 10% center gap. Students use **Continue to split** to preview a holdout, apply it, then sweep polynomial degree, spline interior knots, trigonometric harmonics or maximum tree leaves through 20 on the same 100-reading exercise. A signed-out Chrome session reproduced the classroom exercise on GitHub Pages and downloaded the editable Python notebook. The next classroom trial is with students. [Student viewer](https://vnannen.github.io/signals-and-models/) · [Center-gap classroom trial](docs/validation/viewer-iterations.md#from-a-center-gap-to-a-held-out-prediction) · [Four-family scores](docs/validation/viewer-iterations.md#sweeping-four-model-families-to-20)

### Compare models and reconstruct gaps

The next curve-fitting milestone lets students compare predictions on noisy held-out readings with recovery of the clean source inside a gap. Keep the draw, mask and split fixed while they try the following.

1. Replace **Fit degree** and the separate sweep button with one comparison action. For polynomials, use **Maximum degree** and **Compare degrees 0–20** when the endpoint is 20. Use knots, harmonics or leaves for the other families. Selecting a point or table row inspects that fit.
2. Give **Error by model complexity** the same responsive plot height as **Observations and fit**. Add **Y-axis zoom** alongside **Log MSE**. Try the full range and views that place the highest 10%, 20% or 50% of visible scores above the plot. Mark off-scale values and keep every complexity selectable.
3. Highlight the three lowest **Test MSE** scores and the three lowest **Source MSE in gaps** scores separately in the graph and table. Each ranking appears with its own reveal.
4. Put the selected model, training and test counts and all three score labels together under **Observations and fit**. Keep each reveal beside its score. Put setup details in the panels where the student chose them.
5. Add **Linear interpolation** with a **Smoothing** menu offering **None**, **Box** or **Gaussian**. For either kernel, show **Smooth then interpolate** and **Interpolate then smooth** in the **Order** menu. Students enter a maximum box width or Gaussian σ in x units and choose **Compare widths**. For the first classroom trial, compare plain interpolation with ten evenly spaced positive widths through that maximum. Use the same widths, held-out readings and clean gap locations for either order. [Smoothing and interpolation](docs/technical-roadmap.md#how-should-smoothing-and-linear-interpolation-work-together)
6. Give a settings panel with unapplied edits a light red background, open or folded. While it is open, show **Discard changes** and **Apply changes** directly below the heading. When folded, keep the usual summary of applied settings with the tint as the only visible indication. This includes settings that currently take effect immediately, such as a missing-data pattern or the number of sensors. [Draft behavior and classroom check](docs/requirements.md#planned-panel-editing-behavior)

The classroom check is to pick a model while the test scores are hidden, reveal each ranking, and explain why the same model can occupy different places in the two lists. A later selection exercise will reserve independent final readings before students compare candidate models. [Acceptance criteria](docs/requirements.md#planned-curve-fitting-comparison)

## Source generators from the thesis viewer

Students can draw several polynomials of the same degree, several sums with the same number of frequencies, or several staircases with the same number of jumps. Every parameter is editable. The source menu also offers the driven pendulum, Thom map, Lorenz attractor and five-lag autoregression from the original C++. Each produces a trajectory that can be measured repeatedly. [Seeded examples and browser trial](docs/validation/viewer-iterations.md#recreate-a-source-and-measure-its-trajectory)

## Missing regions and split comparison milestone

This earlier milestone introduced separate measurement and splitting actions, a fresh seed for every draw and independent test and source reveals. At that revision the generator skipped gaps while drawing points. [Historical two-split experiment](docs/validation/viewer-iterations.md#measure-once-and-try-both-splits)

## Source design and preview milestone

Students can now design a sum of sine waves or a polynomial, preview it on its own and accept it before taking measurements. The step preset is also available. In the Chrome trial on 30 November 2026, the cubic `1 − 2x + 3x³` had preview values 0, 1 and 2 at x = −1, 0 and 1. Changing the noise and resampling kept those values fixed. [Repeat the exercise](docs/validation/viewer-iterations.md#design-and-measure-a-source)

## Browser model comparison milestone

The earlier Chrome trial verified a sweep of degrees 0 through 12. Students can reopen it with **Open worked example**. On seed 23, degree 7 has a lower held-out error than degree 12. [Reproduce the comparison](docs/validation/viewer-iterations.md#browser-model-comparison)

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
- **Off-scale predictions.** The degree-12 right-edge example now reports that part of the fit lies outside the plot and offers its full y range. Marking the exact exit locations remains a refinement.
- **Repair the simulated forecast for a valid seed.** Seed `2463401483` can feed zero into the logarithm used for Gaussian innovations. Before using the forecasting exercise in class, check that this seed produces a reproducible, finite series and finite scores for every forecast model.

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
6. **Forecast a time series with AR and ARMA models.** Generate a seeded stationary series at regular time intervals. Start with AR(1) and add ARMA(1,1) to show how past shocks can also help predict the next observation. Fit on the first part of the series and forecast a contiguous block of later observations from the same cutoff. Compare forecast MSE at the same horizons with the training mean and a forecast that repeats the last training value. Check that changing the held-out values changes the scores while the forecasts stay fixed. Use a prepared extract of hourly electricity demand in Tétouan to compare these models with daily and weekly seasonal forecasts. Keep the course extract in the course area with its source, license, and preparation notes. A later exercise can compare this with rolling one-step forecasts that use each new observation once it arrives. [Time-series evaluation](https://otexts.com/fpp3/tscv.html)

The review's independent high-precision spot checks agreed with noisy polynomial fits through degree 100. To establish fidelity to the thesis, still compare degrees 6, 17, 43 and 100 with the original per-coefficient rounding during back-substitution. The choice of arithmetic library for the restoration, numerical tolerances, classroom timing target and delivery date are open. [Reference exercise](docs/validation/reference-experiment.md)
