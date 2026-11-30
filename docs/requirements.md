# Requirements

## Learning outcome

Given a prepared predictor and response, students fit candidate polynomial degrees on a common training sample, predict which will generalize best, and check that prediction on a common held-out sample. They identify which candidate has the lowest observed test mean squared error and explain where the training-error ranking agrees or differs.

For the next lesson after feature engineering and missing values in pandas, students reconstruct missing readings inside an observed range. They explain how accurately a fit predicted hidden measurements and how accurately it recovered the simulated curve across the gap. The first delivered part is designing and accepting the source before sampling it. [Development roadmap](../ROADMAP.md) · [Verified source exercise](validation/viewer-iterations.md#design-and-measure-a-source)

## What students must demonstrate

- State the prediction task. Identify the available input x, the response y, and the population or range of x for which the prediction is intended. Explain one assumption behind the chosen model. In a simulation, the source is known to the experimenter. The learner fits its coefficients from the training observations.
- Compare every candidate with a degree-zero baseline. Fit the mean of the training responses once and use that same value to predict every test response. Include its training and test MSE beside the candidate degrees.
- Use a fitted model for one held-out observation. Show x, predicted response, observed response, and signed residual (observed minus predicted). Connect that point on the plot to its contribution to mean squared error.
- Communicate a finding. Identify where the model improves on the baseline, point to evidence from the plot and test errors, and give one limitation related to the noise, sample size or coverage of x.

## Experiment workflow

1. Choose a source independently of the fitted model family. Set the number and settings of sinusoidal components or the degree and coefficients of a polynomial. Preview the clean curve on its own, revise it, then accept one realization for subsequent measurements. Keep the step preset available.
2. Choose where observations occur along x. Support uniform coverage, clusters, sparse regions and intervals with zero sampling probability. At each sampled x, add a draw from the selected y measurement-noise distribution to the source value. Expose parameters appropriate to each law, including Gaussian spread, uniform bounds, the rate of the original symmetric exponential noise, and Cauchy scale.
3. Select training and test data. Students can draw two independent samples from the same realized source, randomly partition one sample by fraction or count, or reserve one or more x intervals for testing and train on the complement. Show the roles on the data plot and preserve the assignment across fits.
4. Choose a parametric model family, initially polynomials. Fit one degree using the training observations and inspect its curve, predictions, training MSE and held-out MSE.
5. Fit every degree in a chosen range on the same split. Plot training and test MSE against the number of fitted parameters, with degree also identified. Degree d has d + 1 coefficients, so the constant baseline appears at one parameter. Apply the classroom test-result reveal to both the graph and table.

## Missing-data exercise

- Generate the measurements before masking y values. Preserve the recorded x, y and role of each point so students can change the mask on the same data. Optional x measurement error needs its own distribution and the true and recorded positions. Sampling density describes where observations occur.
- Support a random mask, an interior band and a held-out edge. In an interior band, compare a fitted model with straight-line interpolation between the visible neighbors. A region with zero sampling coverage still permits fitting elsewhere and scoring against the simulated curve in the gap.
- Keep candidate comparisons on the same training and validation observations. Allow the instructor to hide the source during selection. After the student commits to a model, score its prediction against untouched readings from the target region where available. Separately report recovery error against the clean source on a fixed grid in that region.

## People and use cases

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
| Generate and inspect a source and samples. | Choose two different source types in turn. For each, switch x sampling between uniform and clustered and switch y noise between Gaussian and Cauchy. With identical settings and fixed nonzero seeds, reproduce the observations. |
| Choose training and test samples separately. | Change only the test sample and verify that coefficients and training error stay fixed. Recompute test error on the replacement sample. |
| In the slide exercise, compare polynomial degrees 6, 17, 43 and 100 on one sample of 300 training points. | Switching degree changes the fit while preserving the sample. Reset restores the initial view and the same data. |
| Let students predict before revealing the 3,000 held-out points. | Students can inspect the curve and training mean squared error at each degree. Reveal shows held-out observations and test mean squared error. Held-out points never enter fitting. |
| Preserve the original numerical experiment. | Keep working precision and coefficient rounding distinct. Check predictions and both error measures at all four degrees against an independent high-precision calculation using the same rounding rules. Record tolerances and their rationale before accepting a port. |
| Make the result usable in class. | Complete the exercise using a keyboard. Identify both samples without color cues and read both error measures as text. Measure degree-100 fit time on an agreed student device and verify controls respond during calculation. |

## Requirements inherited from the original viewer

Students should be able to select a plotted object, inspect its mathematical settings, and see the effect of an edit. Long computations should report progress and allow cancellation. A saved experiment should reopen at the point where the student left it, including the realized samples and their roles. For the first prototype, check this by reopening one experiment and comparing both samples and the table of errors.

The historical scope also includes XML project files, importing samples, drawing and editing points, publication-quality plots, and documenting the algorithms that affect results. Historical XML compatibility and the delivery order of these capabilities remain open. [Original program requirements](https://volker.nannen.com/work/mdl/manual/requirements.html)
