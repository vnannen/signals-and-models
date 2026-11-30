# Architecture

## Tested browser prototype

The two HTML pages load JavaScript and CSS directly. On the curve page, a source preset supplies y at each drawn x. Separate seeded random streams control x sampling, y noise and random partitioning. A split assigns every generated point to training or test. The browser worker takes both samples, estimates a model using training observations, then reports the curve and the two mean squared errors. The page controls the test reveal. [Generator and polynomial solver](../web/model.js) · [Other curve families](../web/curve-models.js) · [Page and worker](../web/app.js)

Polynomial fitting and error evaluation use degree-dependent BigInt fixed-point arithmetic. The other curve families use double precision. The time-series page fits models on observations before a fixed cutoff and compares their forecasts on the following block. [Forecast models](../web/forecast-models.js) · [Verified browser workflow](validation/viewer-iterations.md#browser-model-comparison)

## Planned source and measurement workflow

Retain the accepted source parameters, realized measurements and subsequent mask or split as separate parts of the experiment. Resampling uses the accepted source. Changing a mask reassigns existing measurements. Fit each candidate on the visible training data. Evaluate the chosen model against reserved readings and against a fixed clean-source grid in the region of interest. [Requirements](requirements.md#missing-data-exercise)

For the thesis comparison, keep coefficients at the required precision through evaluation. The historical solver sets working precision from the degree, while its back-substitution rounds individual coefficients according to separate settings. A reference calculation must specify both.

A C++ core compiled to WebAssembly is a candidate. Choose the implementation after it reproduces the [reference experiment](validation/reference-experiment.md) and its degree-100 timing has been measured on a student device.

## Project and interface responsibilities

The original project module owns the processes, distributions, samples, fitted models and selection methods, and performs the mathematics. The menu manages project files. The editor changes objects, and the plot lets students select and observe those same objects. Preserve these responsibilities in the browser. A numerical prototype can exercise the project directly, before either view exists. The original used XML across module boundaries and for persistence. The browser's internal interface and support for historical files can be decided separately. [Functional division](https://volker.nannen.com/work/mdl/manual/modules.html)

The original C++ application used Qt for portability and MAPM for decimal-digit floating-point control. In the manual’s section 3.4, a sample’s power sums form the polynomial normal equations. The solver reuses a triangularized system across degrees and rounds each coefficient during back-substitution. Record the working precision and the requested coefficient precision in decimal digits when comparing results. [Programming environment](https://volker.nannen.com/work/mdl/manual/environment.html)
