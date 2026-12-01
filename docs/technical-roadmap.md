# Technical roadmap

The [development roadmap](../ROADMAP.md) orders student-facing capabilities. This page holds open investigations and the evidence that could settle them.

## How closely does the browser reproduce the thesis fits?

The browser passes an exact small example and a degree-100 fit to a cubic on exactly representable inputs. The thesis also varied coefficient precision during back-substitution. Recover the original 300 training and 3,000 test coordinates if available, or identify a fixed reconstruction. Compare predictions and both errors at degrees 6, 17, 43 and 100 under stated working precision, per-coefficient rounding and tolerances. Use the result to decide which arithmetic and rounding choices the restoration needs. [Reference protocol](validation/reference-experiment.md#historical-classroom-case)

## How does sampling coverage affect model rankings inside a gap?

For one accepted source, hold the observed data, mask and candidate fits fixed. Score predictions at the hidden measurement positions and score recovery on an evenly spaced clean grid in the same band. Also evaluate the clean source at the hidden positions. This separates the effect of changing the target from the effect of changing where the score is measured. Repeat with clustered coverage. Record the locations, rankings and which conclusions depend on the sampling design. [First observation](scientific-journal.md#30-november-2026--what-is-the-error-of-the-true-source)

## What can the first PCA exercise reuse?

The browser already exposes seeded source presets and a source evaluator. Evaluate every accepted source on one shared grid, mapping its horizontal coordinate to the existing interval [−1, 1]. Keep the source arrays for mixing and for the final comparison. Pass only the measured sensor columns to PCA. The new work is the ring and sensor measurement controls, a symmetric covariance eigensolver, and the score and correlation displays. Include the exercise page in the classroom ZIP and the desktop app's allowed navigation when packaging it. [Source evaluator](../web/sources.js) · [Measurement model](../web/model.js) · [First milestone](../ROADMAP.md#next-milestone-in-source-separation)

A feasibility check used the current sine and step presets at 256 equally spaced coordinates, with sources at (0.5, 0) and (−0.5, 0), four sensors at the cardinal points on a unit circle, weights of 1/distance and zero noise. Independent PCA of the mixtures gave two nonzero components. With only the sine source active the first component explained 100% of the variance. The separate [two-source reference](scientific-journal.md#when-does-a-high-variance-component-mix-two-sources) fixes the expected 90%/10% shares for testing the browser solver.

## Which pulse and burst models should we use?

These synthetic illustrations are design references for the later pulse and burst source controls. A first check is to hide the labels, change the seed, and ask students to mark a heartbeat and the start of a muscle burst.

![Eight seconds of synthetic heartbeat, diaphragm activity and eye blinks with enlarged details.](figures/event-source-shapes.png)

- **Heartbeat.** Use a template of signed Gaussian waves for P, Q, R, S and T. Let the student change rate, interval variability and spike width while keeping the beat recognizable. PhysioNet's ECGSYN provides a reference for waveform and timing. A direct Gaussian template is a candidate for a small browser and Python implementation. [ECGSYN](https://physionet.org/content/ecgsyn/1.0.0/) · [Gaussian-wave ECG model](https://pmc.ncbi.nlm.nih.gov/articles/PMC3148951/)
- **Eye blink.** Try a broader, asymmetric pulse with editable height and width, variable gaps, occasional pairs and longer pauses. A gamma-shaped template has been fitted to measured vertical eye signals. Use it as a candidate for the blink shape. [NeuroKit template study](https://neuropsychology.github.io/NeuroKit/studies/eog_blinktemplate.html) · [Measured blink timing](https://pmc.ncbi.nlm.nih.gov/articles/PMC3156585/)
- **Muscle burst.** Multiply fast, band-limited irregular fluctuations by a slower activation envelope with a defined start and end. Torres and colleagues used a finite parabolic inspiratory envelope in their simulated diaphragm EMG. Let students change burst strength and inspect its duration in seconds. Preserve each realized burst across sensors. Generate fresh fluctuations for the next burst. The same envelope applied to a regular vibration gives a second, familiar example. [Torres et al., equation 1 and figure 5](https://doi.org/10.1109/JTEHM.2026.3657639)

![One activation envelope applied to a regular vibration and to irregular muscle-like activity.](figures/burst-envelope.png)

At 15 events/min and 40% mean active time, a four-second cycle contains 1.6 s of activity and 2.4 s of quiet on average. For the introductory preset, draw each duration separately within ±10% of its mean. This gives active durations of 1.44–1.76 s and gaps of 2.16–2.64 s. The percentage is a bound for a teaching example. Resting breathing studies found an inspiratory fraction near 0.40 and appreciable breath-to-breath variation. One study reported a coefficient of variation around 18% for the inspiratory fraction. Check how students distinguish a maximum change from a standard deviation. [Resting timing measurements](https://pmc.ncbi.nlm.nih.gov/articles/PMC7253877/) · [Breath-to-breath variation](https://pubmed.ncbi.nlm.nih.gov/3403474/)

![One burst enlarged and three bursts from the same recording, with both quiet gaps labelled.](figures/event-and-sequence.png)

## Which sensor mixtures make source recovery easier?

Try inverse-distance and inverse-square weights at fixed source and sensor positions. Inspect the contributions before adding independent sensor noise. With one noiseless source, every nonzero sensor trace should be proportional to that source. With two sources, compare a geometry that distinguishes them with the [worked mixture](scientific-journal.md#when-does-a-high-variance-component-mix-two-sources). Try muting one accepted source while keeping the other waveforms and noise draw fixed. Decide whether signed electrode polarity helps explain the EMG example, how to scale the weights, and what sensor-count limit keeps the ring legible.

Use a shared, regularly sampled clock and test a rate that resolves the rapid fluctuations. For scoring, settle a one-to-one onset matching rule and its tolerance before comparing detectors. Define how to display correlations for constant traces, nearly tied PCA components, and a false-alarm rate for a recording with zero quiet time. [Student acceptance checks](requirements.md#planned-sensor-and-pca-exercise)

## Earlier questions about extrapolation

- At a held-out edge, compare a polynomial with the existing natural spline's linear continuation. If the task calls for predictions to approach zero or a linear trend, try a trend plus a local correction that decays away from the observations. State the assumed tail behavior before revealing edge measurements. [Current model families](../README.md#open-the-viewer)
- Compare forecast errors by horizon on a series with recurring structure. Use hourly demand first. Weather remains a candidate for testing how long a daily or annual cycle keeps its phase while shorter-lived fluctuations lose predictability. Compare against a seasonal baseline on the same future blocks. [Forecast exercise](../ROADMAP.md#thesis-restoration-and-follow-up-exercises)
