# Project journal

## Repeat a measurement or move the forecast cutoff

On 14 December 2026 we added two ways to ask whether a first result holds up. In Model selection, the Bias and variance exercise draws fresh measurements of one signal and shares each draw across both degrees. It has its own controls so a student can return to an unfinished experiment. Cross-validation answers a different question by splitting the same observations again. [Repeated fits](validation/viewer-iterations.md#compare-bias-and-variance-on-fresh-samples)

The original ARMA example opened with coefficients and a single score for 15 future readings. A simulated campus gives the class a reason to compare the next hour with a whole week. Students can ask whether repeating Sunday makes sense for Monday, choose a model, reveal the result and move the cutoff forward. The original process controls and local file import are still available. [Forecast exercise](validation/viewer-iterations.md#forecast-an-hour-a-day-and-a-week)

## Keep the observation axes steady when revealing a comparison

On 3 December 2026, the instructor reported that revealing a held-out reading could move every training point on screen. Students need a fixed frame to compare the prediction they made with what the sensor recorded. Both curve exercises now set the vertical limits from the source and all available readings before the reveal. A hidden extreme can leave some empty space at first. Test responses stay hidden and only training readings are used for fitting. The same choice keeps a peak inside a missing interval from moving the rest of the curve when it appears. [Paired screenshots and gap example](validation/viewer-iterations.md#reveal-test-readings-and-the-source-on-the-same-axes) · [Plot requirements](requirements.md#two-curve-exercises)

## Give students two recognizable components on the first draw

The earlier opening used inverse-distance gains and Gaussian σ = 0.5. Students trying to identify a physical source immediately faced components that resembled both. We kept the opening sine wave, staircase, four sensors and sample times, tested the three distance rules, and chose linear falloff with Gaussian σ = 0.01. The first reveal now gives each leading component a distinct best match. The previous settings remain available for investigating a harder mixture. Feedback on the six illustrated story choices will guide a later decision about classroom presets. [Matched comparisons](scientific-journal.md#which-distance-rule-gives-two-recognizable-opening-components) · [Student trial](validation/viewer-iterations.md#match-the-opening-sine-and-step-before-adding-noise)

## Starting with a question and a sample

Students found the unframed signals abstract. The first screen now presents measured readings and a training–test split so the class can make a prediction after one click. The six proposed stories give the same workflows a sensor and a concrete question. Students can mark what they recognize and suggest different wording before the pictures become presets. [Story choices](../ROADMAP.md#story-choices-for-the-classroom)

## 2 December 2026 — Sharing one experiment with the class

For a discussion of unusually large errors, everyone needs the same readings and holdout. The settings file records the realized source parameters and the measurement seed so classmates can reproduce the example in an offline browser. It also records the selected model and which answers have been revealed. An instructor can share an exercise with both answers hidden, and students can save the fit they chose. [Example settings](../classroom/cauchy-curve.json)

The browser now applies the current measurement and split settings as soon as the student accepts the source. Students arrive at **Compare models 0–20** and choose when to run the fits. Students can still reopen any stage to change one decision on the same draw. We made the held-out readings independent of the training exclusion because both fits need to answer the same prediction question. The classroom checkpoint is to reopen a partner’s fit and compare it with a fresh draw. [Milestone trial](validation/viewer-iterations.md#compare-a-filtered-fit-and-replay-its-settings) · [Next classroom milestone](../ROADMAP.md#shared-curve-experiments-and-outlier-handling)

## Start with recovery of a complete curve

The classroom tried fitting with a visible source and gaps in the first exercise. Students often described the task as fitting the displayed source. The opening exercise now gives them an uninterrupted sample and removes the clean curve as soon as they generate measurements. They can choose a model, reveal noisy test readings and then reveal the full source to check a different question. The second exercise introduces missing measurements and restricts the clean recovery score to the masked regions. Keeping the same controls and model families lets the class change one part of the task at a time. [Two curve exercises](requirements.md#two-curve-exercises)

## 2 December 2026 — Keeping drafts separate from the displayed experiment

A student can start changing a setting, fold the panel and inspect another curve. The planned light red tint tells them where that draft is. Reopening the panel puts the decision at the top. **Discard changes** restores the settings that produced the displayed result. **Apply changes** uses the new settings. This will give immediately applied controls, including sensor count and the missing-data mask, the same behavior as other settings. [Planned behavior and acceptance check](requirements.md#panel-editing-behavior)

## 2 December 2026 — Choosing a model for prediction or gap recovery

The sweep already lets a student select a single fitted curve. We will give it one comparison button and move the selected model's three scores next to the curve. A high-complexity fit can otherwise set the vertical scale for an entire sweep. In the recorded harmonic example, test MSE was 0.03821 at five harmonics and 707,574 at twenty. A zoomed view and separate rankings for held-out measurements and clean gap recovery will let students discuss which target each fit predicts well. [Recorded comparison](validation/viewer-iterations.md#sweeping-four-model-families-to-20) · [Planned controls and interpolation exercise](../ROADMAP.md#compare-models-and-reconstruct-gaps)

The interpolation exercise will let students apply the same box or Gaussian window in either order. Smoothing first can shift an endpoint and tilt the line across a gap. Interpolating first gives the smoother a complete curve and can round a bend near the edge. Keeping the same width and split lets students attribute the difference to the order of the operations. [Interpolation example](technical-roadmap.md#how-should-smoothing-and-linear-interpolation-work-together)

## 2 December 2026 — Keeping a recording fixed while browsing its signals

A student comparing a source with several noisy sensors needs to know they all belong to one draw. Selecting a waveform now changes the main preview and leaves the recording and its PCA result in place. The folded panels summarize the source and measurement settings and flag pending edits. Students can try an edit, visit a sensor, then return to the draft and decide whether to apply it. [Six-sensor walkthrough](validation/viewer-iterations.md#browsing-sources-and-sensors-on-one-recording)

## 2 December 2026 — Holding the sources fixed while adding sensors

Students can compare two, four and six sensors on one realization. Keeping the source positions and the noise at shared sensor angles fixed lets them attribute differences to the new channels. The ring in this trial used independent Gaussian measurements with σ = 0.5. A noise-free run remains the single-source control. Heartbeat and muscle burst are now editable sources in both exercises. The event editor starts with one complete event and can show three with the surrounding quiet. [Student exercise](../README.md#try-heartbeat-and-muscle-activity) · [Verified comparison](validation/viewer-iterations.md#comparing-sensor-counts-on-pulse-and-burst-sources)

## 2 December 2026 — Putting sensor mixtures and PCA first

Source separation is the student's task and PCA is the first method. We built a separate exercise beside Curve fitting using the existing source families. A sine wave and a staircase give students two shapes they can already identify. Measuring them together and comparing component scores with the known signals makes the mixing geometry testable on its own.

The heartbeat and diaphragm remain the first EMG application. Their event generators follow the PCA setup, with smoothing, slopes and onset detection in a subsequent step. The curve-fitting track also retains its interpolation exercise. [Milestone order](../ROADMAP.md#source-separation) · [Completed classroom walkthrough](validation/viewer-iterations.md#source-separation-on-a-sensor-ring)

## 2 December 2026 — Designing a lesson around recognizable events

We chose an electrical heartbeat and diaphragm muscle activity for the first multisensor exercise. Both recur, but a student can point to the sharp spike of a beat and to the sustained growth in rapid fluctuations during a muscle burst. An eye blink supplies a different pulse for the EEG example. Separating an event's shape from its timing makes the active-to-quiet balance editable. One event gives room to edit its shape. Three events reveal two gaps while preserving the original draw.

The task for PCA is to see whether combining sensors makes a chosen event easier to detect. Students can test this even when a component still contains several sources. We placed smoothing, slope and threshold controls after sensor inspection and PCA so students can compare their inferred onsets with known simulator times. [Student requirements](requirements.md#source-separation-exercise) · [PCA counterexample](scientific-journal.md#when-does-a-high-variance-component-mix-two-sources)

## 1 December 2026 — Taking the worked example into Python

For the classroom pilot we kept the browser as the entry point and paired it with one inspectable Jupyter notebook. A common seed reproduces the viewer's actual measurements and split. Students can revisit an unusually poor prediction in either tool. The accompanying HTML contains the executed notebook and figures for a discussion on computers without a Python environment. [Classroom exercise](../README.md#classroom-exercise)

The proposed direction is to let students take over individual generated Python cells. Feedback on which step students want to edit will guide the first such control. The current notebook covers the two-wave polynomial exercise. Its NumPy fits are checked against the viewer's high-precision solver at the teaching degrees. [Trial evidence](validation/viewer-iterations.md#one-sample-and-50-fresh-draws) · [Roadmap](../ROADMAP.md#classroom-trial-with-one-experiment-and-many-draws)

## 26 November 2026 — Choosing the first checkpoint

The slides give us a user task and published errors. A visually similar curve could still conceal a numerical error. We chose to write down the inputs and expected outputs for a hand-checkable case before selecting a browser arithmetic library. It will check fitting, sample separation and error reporting. The historical degree-100 case must separately test numerical fidelity.

At the next checkpoint, record the prediction, observation, and decision it changed. Keep settings and measurements in the [validation record](validation/reference-experiment.md).

## 26 November 2026 — Checking the first fit

The command-line reference reproduced the hand-calculated coefficients, predictions and errors for the constant, linear and quadratic fits. Replacing only the test responses reversed the test-error ranking. We used Python's exact rational arithmetic so we could check equality on this small case. The historical decimal rounding behavior needs its own comparison. [Results and procedure](validation/reference-experiment.md#first-coding-checkpoint)

## 30 November 2026 — First browser modeling milestone

The exact reference (`1994b43`) and browser exercise (`69d1ef7`) gave us checks for generating a sample and comparing fits. Instructor feedback about regeneration and empty holdouts led to visible status and explanations (`59746de`, `6711b03`). Four curve families, a sample-dependent spline limit and the forecasting page followed (`03de89c`, `824b937`, `6764e30`). We marked the working model comparison as a milestone before changing how students construct experiments. [Worked browser trial](validation/viewer-iterations.md#browser-model-comparison)

**Decision.** A center gap with zero measurements first looked like a reason to block fitting. The missing-data lesson gives that case a purpose. Students can fit the available observations and compare their reconstruction with a simulated source in the gap. To score recovery of a reading, the experiment must have measured it before hiding it. This distinction moved source design and interpolation ahead of further forecasting work in `5db56b7`. It is now part of the requirements. [Scientific observation](scientific-journal.md) · [Learning outcome](requirements.md#learning-outcome) · [Source design milestone](../ROADMAP.md#source-design-and-preview-milestone)

**Working practice.** Routine commits capture the change and the check that supports it. At a milestone we review those notes, update the documents whose conclusions have changed, verify the student workflow, and pair the public revision with a private teaching record. The historical rounding comparison and the three reported browser issues carry forward. [Commit playbook](commit-playbook.md) · [Milestone playbook](milestone-playbook.md) · [Open browser issues](../ROADMAP.md#browser-issues-found-in-review) · [Numerical investigation](technical-roadmap.md)

## 30 November 2026 — Designing the source before measuring it

The earlier page opened on a finished polynomial sweep. We kept that demonstration one click away and made the clean source the starting point for the missing-data lesson. A student can make a prediction about a curve before seeing any observations. Accepting it establishes which signal is being measured. Trying an edit can be reversed while keeping the current measurements and fits.

The cubic trial used the same source, x positions and split for a noise-free and a noisy measurement. It gives the instructor a repeatable way to ask what changed when the measured test error rose. The next checkpoint will reuse a measured sample when students change which readings to hide. [Worked trial](validation/viewer-iterations.md#design-and-measure-a-source) · [Missing-data lesson](../ROADMAP.md#complete-the-missing-data-lesson)

## 30 November 2026 — Measuring before choosing a split

The instructor wanted students to try two ways of dividing a sample they could already see. We moved the split after measurement generation. A fresh seed makes each ordinary draw a new experiment, and the displayed seed lets classmates reproduce one another’s examples. We gave all four missing-data patterns the same total width so the class can vary the arrangement of gaps while controlling how much of the domain is unmeasured.

Two independent reveals preserve the distinction between the response a sensor recorded and the simulated source in a place the sensor never visited. We kept results for the same model across both splits and included the distance to the nearest training reading to help students explain why the test errors differ. [Chrome trial and comparison](validation/viewer-iterations.md#measure-once-and-try-both-splits)

## 30 November 2026 — Recovering the original source generators

The source editor now lets a student hold complexity fixed and change the shape. A polynomial's degree alone does little to show its variety if one power dominates. We kept ordinary power coefficients for hand-entered equations and used bounded Chebyshev terms for random draws. The original step generator flipped between two levels. The classroom version gives each jump its own signed change and location.

The original C++ defined the four requested time series as sources of readings. We restored them to the source selector, where their evolution can be previewed, sampled and scored inside a gap. A source seed fixes the trajectory so a noisy measuring instrument can observe the same event twice. We corrected the Thom map's initial state and checked each series against its compiled updates under matched shocks. The later forecasting exercise still asks a different question about predicting the next block in time. [Original update rules and defaults](architecture.md#historical-time-series) · [Classroom recipe](validation/viewer-iterations.md#recreate-a-source-and-measure-its-trajectory)

## 30 November 2026 — Applying missingness after measurement

The previous exercise filled the requested sample from outside the gaps. Switching the gap therefore changed the data, even when students reused the seed. The new **Missing data** step keeps one complete draw and masks its readings by x. Students can change the mask while controlling the source, sampled positions and measurement errors. We use **Split** for the subsequent assignment of available readings to training and test. Both a random split and a regional split create a holdout.

The regional readout exposes its two denominators. A center band covering 25% of x can contain zero available readings, and reaching 35% of the readings can take more than half of x. We also gave editable decimal source fields explicit pointer and keyboard increments. The earlier number fields accepted free decimal input but their native step arrows had no increment. [Measured example and browser checks](validation/viewer-iterations.md#apply-different-gaps-to-one-measurement-draw)
