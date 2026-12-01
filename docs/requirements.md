# Requirements

## Learning outcome

Given a prepared predictor and response, students fit candidate polynomial degrees on a common training sample, predict which will generalize best, and check that prediction on a common held-out sample. They identify which candidate has the lowest observed test mean squared error and explain where the training-error ranking agrees or differs.

After feature engineering and missing values in pandas, students reconstruct missing readings inside an observed range. They explain how accurately a fit predicted held-out measurements and how accurately it recovered the simulated curve across a masked interval. They compare missing-data patterns on a single complete draw, then compare random and regional splits of the available readings. [Development roadmap](../ROADMAP.md) · [Verified classroom exercise](validation/viewer-iterations.md#apply-different-gaps-to-one-measurement-draw)

## What students must demonstrate

- State the prediction task. Identify the available input x, the response y, and the population or range of x for which the prediction is intended. Explain one assumption behind the chosen model. In a simulation, the source is known to the experimenter. The learner fits its coefficients from the training observations.
- Compare every candidate with a degree-zero baseline. Fit the mean of the training responses once and use that same value to predict every test response. Include its training and test MSE beside the candidate degrees.
- Use a fitted model for one held-out observation. Show x, predicted response, observed response, and signed residual (observed minus predicted). Connect that point on the plot to its contribution to mean squared error.
- Communicate a finding. Identify where the model improves on the baseline, point to evidence from the plot and test errors, and give one limitation related to the noise, sample size or coverage of x.

## Experiment workflow

1. Choose a source independently of the fitted model family. Start the editable curve families at five distinct sine frequencies, polynomial degree 5, or five jumps. At a chosen polynomial degree, wave count or jump count, draw and edit new parameters and replay a source seed. Polynomial and sine draws should vary across the interval, with comparable contributions from several terms when the complexity allows. A staircase has an initial level and an editable location and signed change for every jump. A draw of at least two jumps includes small and large changes. Students can also configure a driven pendulum, Thom map, Lorenz attractor or autoregression. Preview one realization, revise it and accept it before measuring. New measurements must sample that same realization, including its process noise.
2. Start with 100 observations and let students change the count and y noise. **Generate data** takes a complete sample and displays its new random seed of at most six digits. Allow explicit seed replay. Expose appropriate controls for Gaussian, uniform, symmetric exponential and Cauchy noise.
3. Offer **Missing data** after measurement. Start each fresh or seed-replayed draw with **One large center gap**, initially hiding 10% of all measured readings. Students can adjust the percentage or switch to both edges, **three medium gaps** or **10 small gaps** on the same sample. Each pattern should hide the same total, rounded to whole readings. Keep readings at identical x together and show the actual count. Hatch the intervals and count measured, missing and available readings. **None** restores every original position and noisy value. Both training and test exclude masked readings. The fixed Python worked example uses **None** to reproduce its reference scores.
4. In **Missing data**, **Continue to split** closes the panel and moves focus to **Split**. Offer a random holdout, one hand-selected x interval, and three or ten test intervals spread across the available readings. Preview the actual test count and its share of the available readings. **Apply split** confirms the student's choice. For regional holds also show the share of the x range. For one interval, update both shares while endpoints move and accept a target in either unit. Students can compare the same fitted family and complexity across split designs at a common test size.
5. In **Model**, fit one complexity level or sweep all levels through a chosen endpoint using training observations. Default to polynomial degree 20, 20 interior knots for natural cubic splines, 20 trigonometric harmonics and up to 20 tree leaves. If the split has too few distinct training x values, reduce the endpoint and show the available limit. Restore the requested endpoint when a larger split supports it. Plot training and test MSE against fitted model size, with the selected level identified. A degree-d polynomial has d + 1 coefficients. Apply the test-result reveal to both graph and table. The fixed Python worked example uses its original degree-12 endpoint.

Each folded sidebar header identifies its stage and principal settings. Include source complexity, the noise scale in the distribution's own units, the missing and test percentages, and the selected model complexity. Expanding or folding a panel preserves the experiment. Source parameters support typing, pointer adjustments and keyboard increments. Drawn data, pending edits and empty holdouts remain identifiable when settings are folded.

## Missing-data exercise

- Generate the measurements before masking y values. Preserve the recorded x, y and role of each point so students can change the mask on the same data. Optional x measurement error needs its own distribution and the true and recorded positions. Sampling density describes where observations occur.
- Support a random mask, an interior band and a held-out edge. In an interior band, compare a fitted model with straight-line interpolation between the visible neighbors. A region with zero sampling coverage still permits fitting elsewhere and scoring against the simulated curve in the gap. Revealing held-out readings and their errors must work independently of revealing the clean source and its recovery error inside genuine gaps.
- Keep candidate comparisons on the same training and validation observations. Allow the instructor to hide the source during selection. After the student commits to a model, score its prediction against untouched readings from the target region where available. Separately report recovery error against the clean source on a fixed grid in that region.

## Planned sensor and PCA exercise

Students build a system with known sources, observe their mixtures, and decide which signal makes an event easiest to detect. The following checks define the planned exercise.

1. **Edit a source in context.** Arrange one to four sources inside a ring. Selecting a source opens its color-matched editor and waveform preview. Folding the editor leaves the source name and principal settings on the ring. Keep its text label visible as well as its color. Reuse the existing source families and add Pulse (heartbeat or eye blink) and Burst (including muscle activity).
2. **Control the event and the quiet interval.** Use mean events per minute, mean percentage of time active, and timing variation. Show the resulting mean active and quiet durations in seconds. The teaching diaphragm preset starts at 15 bursts/min, 40% active and ±10% variation of each duration. The **1 event** view includes quiet time on either side. **3 events** shows two complete gaps in the same seeded recording. Selecting an event enlarges that realization. The underlying source and its event times can be replayed.
3. **Observe a mixture.** Let students choose the number of evenly spaced sensors outside the ring, the distance weighting, a common measurement noise law and its settings, and the number of observations. All sensors sample the same source realizations at the same times. Selecting a sensor shows its noiseless weighted sum and its measured points. Changing only the measurement seed preserves the sources and gives the sensors fresh, independent errors. Quiet intervals retain their timestamps. A sensor can pick up activity from a different source during a gap between diaphragm bursts.
4. **Compare principal components with the sources.** Compute PCA from the covariance of the centered, same-unit sensor columns. Rank components by eigenvalue and show each score trace, its share of variance, and its sensor weights. Let students predict a match, then reveal the time-aligned true sources beside the scores and inspect a matrix of signed Pearson correlations. Students can reorder source rows and flip the displayed polarity to inspect a match. Keep the time coordinates fixed.
5. **Find the beginning of a burst.** In a later analysis panel, let students choose a sensor or a component, rectify, smooth, take a slope and apply a threshold. Save their predicted onsets before revealing the true events. On a fresh recording, count missed bursts, false alarms per minute of known quiet time and the difference between the detected and true time for each matched onset. A detector that also fires on heartbeats in the gaps should expose those false alarms.

[Development sequence](../ROADMAP.md#planned-multisensor-lesson) · [Waveform examples and open choices](technical-roadmap.md#which-pulse-and-burst-models-should-we-use)

## People and use cases

For the Python classroom trial, a student can reproduce the two-wave worked example in a notebook and repeat a paired comparison on independently generated datasets. Keeping the source, noise law, missing pattern, sample size, split rule and candidate degrees fixed makes the scope of the conclusion explicit. Matching seeds in both tools must reproduce the readings and their training and test assignments. [Student exercise](../README.md#classroom-exercise)

| Stakeholder | What they need | How to check |
| --- | --- | --- |
| Student | Compare fits, predict which degree will generalize, and explain the result using evidence. | Ask a student to complete the experiment from a course link and explain their choice. |
| Instructor | Lead a prediction and reveal, then reset the exercise for another group. | Rehearse the demonstration on a classroom projector. |
| Original author | Judge fidelity to the thesis, including the role of coefficient precision. | Review the reference experiment and any documented differences. |
| Maintainer | Reproduce the numerical checks and publish a static build. | Build from a clean checkout and run the reference comparison. |

The viewer is an interactive scientific instrument. The student chooses a model or a selection method. The software calculates and displays the result. A user task, its inputs, and an observable acceptance check describe this work well. A PEAS specification would become relevant if an autonomous tutor were later asked to observe student actions and choose interventions.

## Proposed requirements for the first classroom release

| Requirement | Acceptance check |
| --- | --- |
| Open an experiment from a course link, without an account or installer. | Serve a static build and complete the exercise in Chrome. Repeat the same exercise in Firefox, Safari and Edge before claiming support. |
| Generate and inspect a source and samples. | Try two source families and all four gap patterns. Verify the count and empty intervals. Click Generate data twice to obtain different seeds and readings. Re-enter a displayed seed with identical settings and reproduce the readings. |
| Choose training and test samples separately. | Change only the test sample and verify that coefficients and training error stay fixed. Recompute test error on the replacement sample. |
| In the slide exercise, compare polynomial degrees 6, 17, 43 and 100 on one sample of 300 training points. | Switching degree changes the fit while preserving the sample. Reset restores the initial view and the same data. |
| Let students predict before revealing the 3,000 held-out points. | Students can inspect the curve and training mean squared error at each degree. Reveal shows held-out observations and test mean squared error. Held-out points never enter fitting. |
| Preserve the original numerical experiment. | Keep working precision and coefficient rounding distinct. Check predictions and both error measures at all four degrees against an independent high-precision calculation using the same rounding rules. Record tolerances and their rationale before accepting a port. |
| Make the result usable in class. | Complete the exercise using a keyboard. Identify both samples without color cues and read both error measures as text. Measure degree-100 fit time on an agreed student device and verify controls respond during calculation. |

## Requirements inherited from the original viewer

Students should be able to select a plotted object, inspect its mathematical settings, and see the effect of an edit. Long computations should report progress and allow cancellation. A saved experiment should reopen at the point where the student left it, including the realized samples and their roles. For the first prototype, check this by reopening one experiment and comparing both samples and the table of errors.

The historical scope also includes XML project files, importing samples, drawing and editing points, publication-quality plots, and documenting the algorithms that affect results. Historical XML compatibility and the delivery order of these capabilities remain open. [Original program requirements](https://volker.nannen.com/work/mdl/manual/requirements.html)
