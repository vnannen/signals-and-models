# Architecture

## Tested browser prototype

The two HTML pages load JavaScript and CSS directly. On the curve page, the editor holds a draft. Accepting it stores a source description for the page session. A sine source records frequency, amplitude and phase for each wave. A polynomial stores coefficients in ascending powers of x. The step preset records its type. A fresh copy of the same parameters recreates the preview. The preview and the measurement generator evaluate the same function. [Source editor](../web/source-editor.js) · [Source evaluation and sampling](../web/model.js)

Separate seeded random streams control x sampling, y noise and random partitioning. Each generated sample retains its settings. The page identifies unapplied edits and keeps a fit attached to the sample that produced it. Accepting a changed source clears the observations and fits, including any running calculation. The browser worker estimates a model from training observations and computes both mean squared errors. The page controls the test reveal. [Page and worker](../web/app.js)

Source evaluation and the non-polynomial fit families use double precision. Polynomial fitting and error calculations use degree-dependent BigInt fixed-point arithmetic with additional decimal places for small responses. Fitting sets its precision from training data. Held-out responses can require extra places when scoring. The time-series page fits on observations before a fixed cutoff and compares forecasts on the following block. [Polynomial solver](../web/model.js) · [Other curve families](../web/curve-models.js) · [Forecast models](../web/forecast-models.js)

## Planned measurement and masking workflow

Extend the accepted source and realized observations with true and recorded x positions for location error. Store the subsequent mask or split separately so changing a mask can reassign the same measurements. Fit each candidate on visible training data. Evaluate the chosen model against reserved readings and against a fixed clean-source grid in the region of interest. [Requirements](requirements.md#missing-data-exercise)

For the thesis comparison, keep coefficients at the required precision through evaluation. The historical solver sets working precision from the degree, while its back-substitution rounds individual coefficients according to separate settings. A reference calculation must specify both.

A C++ core compiled to WebAssembly is a candidate. Choose the implementation after it reproduces the [reference experiment](validation/reference-experiment.md) and its degree-100 timing has been measured on a student device.

## Project and interface responsibilities

The original project module owns the processes, distributions, samples, fitted models and selection methods, and performs the mathematics. The menu manages project files. The editor changes objects, and the plot lets students select and observe those same objects. Preserve these responsibilities in the browser. A numerical prototype can exercise the project directly, before either view exists. The original used XML across module boundaries and for persistence. The browser's internal interface and support for historical files can be decided separately. [Functional division](https://volker.nannen.com/work/mdl/manual/modules.html)

The original C++ application used Qt for portability and MAPM for decimal-digit floating-point control. In the manual’s section 3.4, a sample’s power sums form the polynomial normal equations. The solver reuses a triangularized system across degrees and rounds each coefficient during back-substitution. Record the working precision and the requested coefficient precision in decimal digits when comparing results. [Programming environment](https://volker.nannen.com/work/mdl/manual/environment.html)
