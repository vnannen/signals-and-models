# Architecture

## Tested browser prototype

The two HTML pages load JavaScript and CSS directly. On the curve page, the editor holds a draft. Accepting it stores a source description for the page session. A sine source records frequency, amplitude and phase for each wave. A polynomial stores coefficients in ascending powers of x. The step preset records its type. A fresh copy of the same parameters recreates the preview. The preview and the measurement generator evaluate the same function. [Source editor](../web/source-editor.js) · [Source evaluation and sampling](../web/model.js)

Each generated sample holds its seed, settings, measured (x, y) pairs and excluded x intervals. The generator rejects a candidate location inside a closed gap before evaluating a reading or drawing its noise. It continues until it has the requested count. Separate seeded streams control locations, noise and the random partition. The ordinary draw chooses an unused seed from 0 through 999999 for the current page session. The replay action accepts a specified seed. [Generator and splitter](../web/model.js)

Splitting assigns roles to references to the original points. A random split shuffles a copy of the point list. A regional split tests every recorded x within its inclusive bounds. A new measurement clears the split and comparisons. A new split clears active fits and reveals, and retains comparable results for the same model on the same measurements. Accepting another source also stops a running fit. The worker fits on training observations. It separately scores test readings and 600 deterministic midpoint positions in the missing regions against the clean source. An empty set of targets returns an unavailable score. Each reveal controls its own curve, markers and scores. [Page and worker](../web/app.js) · [Isolation checks](../tests/missing-data.test.cjs)

Source evaluation and the non-polynomial fit families use double precision. Polynomial fitting and error calculations use degree-dependent BigInt fixed-point arithmetic with additional decimal places for small responses. Fitting sets its precision from training data. Held-out responses can require extra places when scoring. The time-series page fits on observations before a fixed cutoff and compares forecasts on the following block. [Polynomial solver](../web/model.js) · [Other curve families](../web/curve-models.js) · [Forecast models](../web/forecast-models.js)

## Next steps for measurement and evaluation

Optional location error will need both true and recorded x positions. The next interpolation baseline will predict between adjacent training readings within an interior gap. A final evaluation after model selection will require an independent sample or readings reserved in advance. [Requirements](requirements.md#missing-data-exercise)

For the thesis comparison, keep coefficients at the required precision through evaluation. The historical solver sets working precision from the degree, while its back-substitution rounds individual coefficients according to separate settings. A reference calculation must specify both.

A C++ core compiled to WebAssembly is a candidate. Choose the implementation after it reproduces the [reference experiment](validation/reference-experiment.md) and its degree-100 timing has been measured on a student device.

## Project and interface responsibilities

The original project module owns the processes, distributions, samples, fitted models and selection methods, and performs the mathematics. The menu manages project files. The editor changes objects, and the plot lets students select and observe those same objects. Preserve these responsibilities in the browser. A numerical prototype can exercise the project directly, before either view exists. The original used XML across module boundaries and for persistence. The browser's internal interface and support for historical files can be decided separately. [Functional division](https://volker.nannen.com/work/mdl/manual/modules.html)

The original C++ application used Qt for portability and MAPM for decimal-digit floating-point control. In the manual’s section 3.4, a sample’s power sums form the polynomial normal equations. The solver reuses a triangularized system across degrees and rounds each coefficient during back-substitution. Record the working precision and the requested coefficient precision in decimal digits when comparing results. [Programming environment](https://volker.nannen.com/work/mdl/manual/environment.html)
