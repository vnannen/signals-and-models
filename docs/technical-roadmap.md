# Technical roadmap

The [development roadmap](../ROADMAP.md) orders student-facing capabilities. This page holds open investigations and the evidence that could settle them.

## How closely does the browser reproduce the thesis fits?

The browser passes an exact small example and a degree-100 fit to a cubic on exactly representable inputs. The thesis also varied coefficient precision during back-substitution. Recover the original 300 training and 3,000 test coordinates if available, or identify a fixed reconstruction. Compare predictions and both errors at degrees 6, 17, 43 and 100 under stated working precision, per-coefficient rounding and tolerances. Use the result to decide which arithmetic and rounding choices the restoration needs. [Reference protocol](validation/reference-experiment.md#historical-classroom-case)

## How does sampling coverage affect model rankings inside a gap?

For one accepted source, hold the observed data, mask and candidate fits fixed. Score predictions at the hidden measurement positions and score recovery on an evenly spaced clean grid in the same band. Also evaluate the clean source at the hidden positions. This separates the effect of changing the target from the effect of changing where the score is measured. Repeat with clustered coverage. Record the locations, rankings and which conclusions depend on the sampling design. [First observation](scientific-journal.md#30-november-2026--what-is-the-error-of-the-true-source)

## How should students smooth the endpoints of a gap?

Start with the last training reading before an interior gap and the first one after it. A straight line between them gives the raw interpolation baseline. For **linear interpolation with smoothed endpoints**, decide how to estimate the response at each anchor x. A mean of a few training readings on that side is easy to explain. A local straight-line fit also accounts for a slope and for unevenly spaced x positions. The smoother and its window size are open choices.

Compare both ideas on a noisy straight ramp and on a step near a gap edge. Which suppresses a single noisy endpoint, and when does a wider window blur a real change? Use only training data to estimate the endpoints. Reveal the clean source afterward to score both methods over the same gap. [Planned exercise](../ROADMAP.md#compare-models-and-reconstruct-gaps)

## How does the PCA exercise measure and mix sources?

The browser samples the accepted source generators at equally spaced times over ten seconds, mapping the interval to the source editor’s coordinates [−1, 1]. Each sensor receives a weighted sum of those same source values and an independent noise draw. Only the measured sensor columns enter the covariance calculation. The reveal compares the component scores with the original source arrays. The browser, classroom ZIP and desktop app use the same implementation. [Source evaluator](../web/sources.js) · [Measurement and PCA implementation](../web/separation-model.js) · [Trial settings](validation/viewer-iterations.md#source-separation-on-a-sensor-ring)

The initial feasibility check placed two sources opposite one another halfway from the center to the sensors, with four sensors at the cardinal points. A sine wave and a staircase sampled at 256 points gave two nonzero components with inverse-distance weights and zero noise. The single-source control gave one. A separate four-reading example fixes expected variance shares and correlations independently of the ring geometry. [Analytical reference](scientific-journal.md#when-does-a-high-variance-component-mix-two-sources)

## Which pulse and burst models should we use?

The shared source editor now implements the four illustrated waveforms. The next classroom check is to hide the labels, change the seed and ask students to mark a heartbeat and the start of a muscle burst. [Implemented waveforms](../web/event-sources.js)

![Eight seconds of synthetic heartbeat, diaphragm activity and eye blinks with enlarged details.](figures/event-source-shapes.png)

- **Heartbeat.** Use a template of signed Gaussian waves for P, Q, R, S and T. Let the student change rate, interval variability and spike width while keeping the beat recognizable. PhysioNet's ECGSYN provides a reference for waveform and timing. The browser uses a direct Gaussian template. [ECGSYN](https://physionet.org/content/ecgsyn/1.0.0/) · [Gaussian-wave ECG model](https://pmc.ncbi.nlm.nih.gov/articles/PMC3148951/)
- **Eye blink.** Try a broader, asymmetric pulse with editable height and width, variable gaps, occasional pairs and longer pauses. A gamma-shaped template has been fitted to measured vertical eye signals. The classroom preset uses a smooth piecewise-cosine rise and recovery. The fitted gamma shape remains an option to compare against measured blinks. [NeuroKit template study](https://neuropsychology.github.io/NeuroKit/studies/eog_blinktemplate.html) · [Measured blink timing](https://pmc.ncbi.nlm.nih.gov/articles/PMC3156585/)
- **Muscle burst.** Multiply fast, band-limited irregular fluctuations by a slower activation envelope with a defined start and end. Torres and colleagues used a finite parabolic inspiratory envelope in their simulated diaphragm EMG. Let students change burst strength and inspect its duration in seconds. Preserve each realized burst across sensors. Generate fresh fluctuations for the next burst. The same envelope applied to a regular vibration gives a second, familiar example. [Torres et al., equation 1 and figure 5](https://doi.org/10.1109/JTEHM.2026.3657639)

![One activation envelope applied to a regular vibration and to irregular muscle-like activity.](figures/burst-envelope.png)

At 15 events/min and 40% mean active time, a four-second cycle contains 1.6 s of activity and 2.4 s of quiet on average. For the introductory preset, draw each duration separately within ±10% of its mean. This gives active durations of 1.44–1.76 s and gaps of 2.16–2.64 s. The percentage is a bound for a teaching example. Resting breathing studies found an inspiratory fraction near 0.40 and appreciable breath-to-breath variation. One study reported a coefficient of variation around 18% for the inspiratory fraction. Check how students distinguish a maximum change from a standard deviation. [Resting timing measurements](https://pmc.ncbi.nlm.nih.gov/articles/PMC7253877/) · [Breath-to-breath variation](https://pubmed.ncbi.nlm.nih.gov/3403474/)

![One burst enlarged and three bursts from the same recording, with both quiet gaps labelled.](figures/event-and-sequence.png)

## Which sensor mixtures make source recovery easier?

The current ring uses up to three sensors per source and unnormalized inverse-distance, inverse-square or linear gains. The linear gain ranges from one at the nearest possible separation to zero at the farthest. Keep the sources fixed, select a sensor, switch the distance rule and inspect which source gains or loses influence. Future experiments could mute a source while preserving all positions and noise draws, or introduce signed electrode polarity for the EMG example. [Sensor-ring walkthrough](validation/viewer-iterations.md#source-separation-on-a-sensor-ring)

Constant traces have an undefined correlation, shown as a dash. For nearly tied eigenvalues, investigate how to show that small changes can rotate components within the same subspace. Compare the 256-reading opening sample with 2,001 readings over the same ten seconds to investigate how sampling affects the detail visible in a muscle burst. Before scoring a detector, settle the matching tolerance for onsets and how to report false alarms for a recording with zero quiet time. [Student acceptance checks](requirements.md#source-separation-exercise)

## Earlier questions about extrapolation

- At a held-out edge, compare a polynomial with the existing natural spline's linear continuation. If the task calls for predictions to approach zero or a linear trend, try a trend plus a local correction that decays away from the observations. State the assumed tail behavior before revealing edge measurements. [Current model families](../README.md#open-the-viewer)
- Compare forecast errors by horizon on a series with recurring structure. Use hourly demand first. Weather remains a candidate for testing how long a daily or annual cycle keeps its phase while shorter-lived fluctuations lose predictability. Compare against a seasonal baseline on the same future blocks. [Forecast exercise](../ROADMAP.md#thesis-restoration-and-follow-up-exercises)
