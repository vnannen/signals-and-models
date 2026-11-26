# Proposed architecture

Generate the chosen source trajectory once. For each sample, draw x positions over its support and add measurement noise to the corresponding source values. For independently drawn samples, retain both sets of observations and their generation settings. For a partition of one sample, retain the original observations, split settings and assignment of each observation. Single fits and degree sweeps consume the same assignment. The student assigns their training and test roles and selects a degree. A background worker receives training coordinates and the fitting settings and returns coefficients. An evaluator uses those coefficients to calculate predictions and mean squared errors on each sample. The interface displays the training results immediately and reveals the test results when requested.

Keep coefficients at the required precision through evaluation. Convert predictions to screen coordinates at the plotting boundary. The historical solver sets working precision from the degree, while its back-substitution rounds individual coefficients according to separate settings. A reference calculation must specify both.

A C++ core compiled to WebAssembly is a candidate. Choose the implementation after it reproduces the [reference experiment](validation/reference-experiment.md) and its degree-100 timing has been measured on a student device.

## Project and interface responsibilities

The original project module owns the processes, distributions, samples, fitted models and selection methods, and performs the mathematics. The menu manages project files. The editor changes objects, and the plot lets students select and observe those same objects. Preserve these responsibilities in the browser. A numerical prototype can exercise the project directly, before either view exists. The original used XML across module boundaries and for persistence. The browser's internal interface and support for historical files can be decided separately. [Functional division](https://volker.nannen.com/work/mdl/manual/modules.html)

The original C++ application used Qt for portability and MAPM for decimal-digit floating-point control. In the manual’s section 3.4, a sample’s power sums form the polynomial normal equations. The solver reuses a triangularized system across degrees and rounds each coefficient during back-substitution. Record the working precision and the requested coefficient precision in decimal digits when comparing results. [Programming environment](https://volker.nannen.com/work/mdl/manual/environment.html)
