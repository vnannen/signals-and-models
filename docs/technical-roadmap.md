# Technical roadmap

The [development roadmap](../ROADMAP.md) orders student-facing capabilities. This page holds open investigations and the evidence that could settle them.

## Tuning the illustrated story presets

Use the selection sheet to find out which diagrams students recognize and which questions they want to answer. The following settings are starting points for those trials. The picture buttons are planned for the right side of the exercise. [Story selection sheet](../classroom/story-selection.docx)

| Story | First experiment to try |
| --- | --- |
| Follow the ball | Simulate one second of flight. Map time to x = 2t − 1 and use height 2.425 − 1.225x² metres. Start with 100 noisy heights, Gaussian σ = 0.06 m, measurement seed 23 and a 30% random holdout. Compare two polynomial degrees before revealing the tracking errors. |
| Out of frame | Reuse that exact flight and draw. Mask the middle 35% of readings around the apex and hold out 30% of the remainder. Ask for the peak height in metres from a straight-line bridge and a quadratic fit. Reveal the flight path after students write their estimates. |
| Trace a heartbeat | Start with the simulated heartbeat at 60 beats/min and regular timing. Try a 100 ms QRS width and 1,000 observations over ten seconds. Give students the one-second period (0.2 on the viewer’s normalized axis) and investigate how many harmonics capture the spike. |
| The silent thermometer | Use a smooth daily cycle with a central recording outage and label temperature in °C and time in hours. Check whether students distinguish a held-out reading from a temperature they can only estimate. |
| Heartbeat or breath? | Mix the heartbeat pulse and diaphragm-muscle bursts at four chest electrodes. Try 2,001 observations in ten seconds. Let students mark the onset of a burst, then use correlations with the sources to check which component helps. |
| Blink or brain rhythm? | Mix the blink pulse with a simulated 10 Hz rhythm. Vary their relative amplitudes on the same measurement draw. Ask students to recognize the waveforms and check whether their component rankings change. |

In the ball trial above, the simulated height at 0.5 s is 2.425 m. With the gap, the straight-line bridge gives 2.137 m, the quadratic gives 2.403 m and the degree-12 polynomial gives 7.184 m. These values give the instructor a check on the seed and settings.

For the two PCA stories, check that the question makes sense when a component still contains both sources. For the ball pair, check that students notice the readings shared between the exercises and can explain why a prediction at the apex is harder after the gap opens.

## How could students export their current experiment to Python?

A Jupyter notebook can be downloaded by the static page as a version 4 `.ipynb` file. Put the applied experiment settings, including the realized seed, in one editable cell. Keep a fixed sequence of cells for the source, measurements, optional mask, training–test split, fit, plots and scores. A final cell can repeat the comparison on fresh seeds. Students can run the downloaded file locally in Jupyter. [Jupyter notebook format](https://nbformat.readthedocs.io/en/latest/format_description.html) · [Saved experiment example](../classroom/cauchy-curve.json)

The existing worked notebook supplies the seeded sampler, random split and a polynomial fit for one two-wave Gaussian exercise. In a template trial, two fresh Jupyter kernels ran the same code on the five-frequency Cauchy example. Changing only the training-exclusion setting reproduced the browser’s 66 and 70 fitted readings and all three displayed degree-7 scores. A first export could expose the supported sine, noise and polynomial settings from the current exercise. For each new setting, compare measured values and training–test assignments before checking the fitted scores. Other source and fit families need their own Python implementations and reference cases. NumPy uses double precision for these fits. Reproducing the browser’s highest polynomial degrees also calls for matching its precision and rounding. [Worked notebook](../web/one-sample-many-samples.ipynb) · [Reference classroom results](validation/viewer-iterations.md#compare-a-filtered-fit-and-replay-its-settings)

## How closely does the browser reproduce the thesis fits?

The browser passes an exact small example and a degree-100 fit to a cubic on exactly representable inputs. The thesis also varied coefficient precision during back-substitution. Recover the original 300 training and 3,000 test coordinates if available, or identify a fixed reconstruction. Compare predictions and both errors at degrees 6, 17, 43 and 100 under stated working precision, per-coefficient rounding and tolerances. Use the result to decide which arithmetic and rounding choices the restoration needs. [Reference protocol](validation/reference-experiment.md#historical-classroom-case)

## Does filtering improve recovery on fresh draws?

Keep the five-frequency source, Cauchy noise scale, measurement count, holdout percentage and polynomial degree fixed. For each new measurement seed, fit degree 7 twice on the same split, using all training readings and then excluding the 5% furthest from median training y. Record the change in whole-curve MSE and in MSE on the common test readings. Count how often each improves and inspect a draw where they disagree. The seed-23 result gives the class a reproducible starting point. [Shared-draw observation](scientific-journal.md#why-can-a-close-curve-fit-still-have-a-large-test-error)

## How does sampling coverage affect model rankings inside a gap?

For one accepted source, hold the observed data, mask and candidate fits fixed. Score predictions at the hidden measurement positions and score recovery on an evenly spaced clean grid in the same band. Also evaluate the clean source at the hidden positions. This separates the effect of changing the target from the effect of changing where the score is measured. Repeat with clustered coverage. Record the locations, rankings and which conclusions depend on the sampling design. [First observation](scientific-journal.md#30-november-2026--what-is-the-error-of-the-true-source)

## How should smoothing and linear interpolation work together?

The raw model joins consecutive training observations in order of x. In **Smooth then interpolate**, estimate each training y from the original readings, weighting by distance in x and dividing by the sum of the weights. Join those estimates with straight segments. An interior gap receives a straight line between the two smoothed endpoints. [NumPy linear interpolation](https://numpy.org/doc/stable/reference/generated/numpy.interp.html) · [Nadaraya–Watson kernel weights](https://fda.readthedocs.io/en/stable/modules/misc/autosummary/skfda.misc.hat_matrix.NadarayaWatsonHatMatrix.html)

In **Interpolate then smooth**, draw the raw line first. Apply the same kernel and width to values along that curve, for example on an evenly spaced x grid. A centered box window entirely inside a straight segment returns its midpoint value. Where the window spans a bend, it can round the corner. Russo and colleagues used this order to fill blink gaps in pupil recordings before applying a five-sample moving average. [Pupillometry study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7677588/)

**Box** gives weight 1 to readings within half the selected full width, including the boundary, and 0 outside. **Gaussian** gives a reading at distance d the weight exp(−d²/(2σ²)). Measure both widths in x units so the same setting covers the same distance in dense and sparse parts of the trace. A narrow gap can have readings on both sides close enough to influence a smoothed value. R's `ksmooth` offers the same two kernel shapes and uses its own bandwidth convention. For a Python replication, use the displayed full width or σ explicitly. [R kernel regression smoother](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/ksmooth.html) · [SciPy Gaussian window](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.windows.gaussian.html)

For a hand check, use training positions 0, 1, 2 and 6 with responses 0, 6, 0 and 4. With a box of full width 2, smoothing first gives training values 3, 2, 3 and 4. The line between the last two predicts 3.5 at x = 4. Interpolating first gives values 1, 2 and 3 at x = 3, 4 and 5. Their centered box average at x = 4 is 2. Both orders use the same four training readings. [Exercise and checks](../ROADMAP.md#compare-models-and-reconstruct-gaps)

The bandwidth is a model-selection setting, like polynomial degree. For the first classroom trial, set the comparison step to one tenth of the maximum entered by the student. On the interval [−1, 1], a maximum box width of 0.40 gives a step of 0.04. A step equal to one tenth of the whole x span would give just two positive candidates in that range. Choosing a smaller maximum lets students examine light smoothing more closely. At zero, show the raw interpolant. In sparsely sampled regions, several small box widths can include exactly the same training neighbors and give the same smoothed values.

## How can students estimate sinusoidal frequencies?

The existing **Trigonometric regression** fits a mean and K sine/cosine pairs at frequencies k/P, for k from 1 through K and the student's chosen period P. There are 2K + 1 fitted coefficients. As a numerical check, take the default five-component sine, 100 noiseless readings, measurement seed 23, a 10% center gap and a 30% random holdout. The five-harmonic fit with period 2 gave test MSE below 10⁻²⁴ on the 27 held-out readings. Changing just the period to 1 raised test MSE to 0.1192. The source generator also accepts frequencies between these harmonics. [Try the current model](../README.md#open-the-viewer)

On a complete, equally spaced grid, keeping the K Fourier frequency pairs with the largest energy gives the least squared reconstruction error among all such K-pair choices, with the mean included. This follows from orthogonality. Between-grid frequencies can spread power across bins, and gaps can introduce competing peaks. A single repeating nonsinusoidal waveform can also produce several harmonics. [Discrete Fourier transform and energy](https://www.math.ucdavis.edu/~saito/courses/ACHA.s04/dft.pdf) · [Lomb–Scargle and sampling aliases](https://docs.astropy.org/en/stable/timeseries/lombscargle.html)

A possible second exercise would estimate each frequency from the training readings. Use peaks in a Fourier spectrum on a regular grid or a Lomb–Scargle periodogram at irregular training positions to propose frequencies. Refine them jointly by nonlinear least squares, solving for the mean and sine/cosine coefficients by linear least squares at each trial set of frequencies. With K distinct, identifiable frequencies and nonzero amplitudes, this model has 3K + 1 fitted parameters. The astronomical package Period04 uses frequency searches and simultaneous fitting. [NIST sinusoidal fitting example](https://www.itl.nist.gov/div898/handbook/eda/section4/eda4253.htm) · [Lenz and Breger's Period04](https://www.cambridge.org/core/journals/proceedings-of-the-international-astronomical-union/article/period04-a-software-package-to-extract-multiple-frequencies-from-real-data/854E8530717A86F582C77D1AFF73E67A)

For teaching, compare K = 1, 2 and 3 first on a source with harmonically related frequencies and then on a source with independently chosen frequencies. Use validation readings to choose K and an untouched test set to check prediction. Afterward reveal the source frequencies so students can separately check which oscillations they recovered.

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

The four-sensor opening now gives a repeatable reference for varying measurement noise. A separate investigation can vary the source parameters and amplitudes while retaining the geometry, then check whether the same two matches persist or change order. [Fixed-source, 50-seed comparison](scientific-journal.md#which-distance-rule-gives-two-recognizable-opening-components)

Constant traces have an undefined correlation, shown as a dash. For nearly tied eigenvalues, investigate how to show that small changes can rotate components within the same subspace. Compare the 256-reading opening sample with 2,001 readings over the same ten seconds to investigate how sampling affects the detail visible in a muscle burst. Before scoring a detector, settle the matching tolerance for onsets and how to report false alarms for a recording with zero quiet time. [Student acceptance checks](requirements.md#source-separation-exercise)

## Earlier questions about extrapolation

- At a held-out edge, compare a polynomial with the existing natural spline's linear continuation. If the task calls for predictions to approach zero or a linear trend, try a trend plus a local correction that decays away from the observations. State the assumed tail behavior before revealing edge measurements. [Current model families](../README.md#open-the-viewer)
- Compare forecast errors by horizon on a series with recurring structure. Use hourly demand first. Weather remains a candidate for testing how long a daily or annual cycle keeps its phase while shorter-lived fluctuations lose predictability. Compare against a seasonal baseline on the same future blocks. [Forecast exercise](../ROADMAP.md#thesis-restoration-and-follow-up-exercises)
