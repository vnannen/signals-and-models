# Architecture

## Tested browser prototype

The exercise pages load JavaScript and CSS directly. On the curve page, the editor holds a draft. Accepting it stores the source parameters for the page session. Sine waves record frequency, amplitude and phase. A polynomial stores weights in ascending degree in either the power or Chebyshev basis. A staircase records its initial level and an ordered list of jump locations and signed changes. At each location it takes the new level. The preview, measurement generator and clean gap targets use the same evaluator. [Source editor](../web/source-editor.js) · [Source evaluation](../web/sources.js) · [Measurement](../web/model.js)

Each generated sample holds its seed, settings and the complete list of measured (x, y) pairs. Separate seeded streams control locations, noise and the random partition. The ordinary draw chooses an unused seed from 0 through 999999 for the current page session. Every draw starts with the full sample available. [Measurement generator](../web/model.js)

The missing-data stage sizes its x intervals from the ranks of the complete measured sample. For distinct x positions each pattern hides the nearest whole number to the requested percentage. A center gap hides the middle ranks and the edge pattern hides both tails. Three and ten gaps divide the ordered sample into groups of similar size and take the middle ranks of each. Cumulative rounding preserves the total. Boundaries lie between distinct readings, so a group at identical x stays together. The filter preserves the original order and noisy values. A new mask clears the split, fits, comparisons and reveals. Removing the mask restores the original sample. Clean-source recovery uses 600 points spaced uniformly in x across the union of the gaps. [Masking and isolation checks](../tests/missing-data.test.cjs)

Splitting acts on available points. A random split shuffles a copy. Three- and ten-region splits use the same rank-based band selection on the available x coordinates. Each design produces one training set and one test set. In a hand-selected region, both endpoints are inclusive. Sizing by x width centers that interval and moves it inward at the domain edges. Sizing by reading count favors the attainable count closest to the target, then the band nearest the current midpoint. The live preview and applied split use the same assignments. The worker fits only on training observations and reports separate scores for test readings and the clean source in the gaps. An empty set of targets returns an unavailable score. [Page and worker](../web/app.js) · [Percentage and split checks](../tests/missing-data.test.cjs)

Source evaluation and the non-polynomial fit families use double precision. Polynomial fitting and error calculations use degree-dependent BigInt fixed-point arithmetic with additional decimal places for small responses. Fitting sets its precision from training data. Held-out responses can require extra places when scoring. The time-series page fits on observations before a fixed cutoff and compares forecasts on the following block. [Polynomial solver](../web/model.js) · [Other curve families](../web/curve-models.js) · [Forecast models](../web/forecast-models.js)

## How a source is drawn

A new curve experiment copies one of three editable presets with five active sine frequencies, a degree-five polynomial in the Chebyshev basis, or five signed jumps. The worked example loads its original two-wave source, 80 readings and degree-12 sweep explicitly. Stored recipes that name a source by string still resolve to their original parameters so their seeds can be replayed. [Preset and replay tests](../tests/source-editor.test.cjs)

Random polynomial weights have similar magnitudes on the nonconstant Chebyshev terms. Each term is bounded on [−1, 1]. For degrees of three or more, the generator checks the range of the curve in each quarter of the domain and favors draws that vary across all four. Clenshaw evaluation avoids expansion into powers of x. The sampled preview includes extra points near both endpoints. Sine draws take one frequency from each of several separated bands, with independent phases and comparable amplitudes. Both generators rescale all terms together. The step generator spaces locations across the domain, mixes two ranges of jump sizes and changes direction when a proposed jump would leave its permitted range. These distributions give students examples to compare at a fixed complexity. [Shape and replay checks](../tests/source-generators.test.cjs)

## Historical time series

The update rules come from `src/timeseries.cpp` in the original distribution. The common output is an offset plus a scaled coordinate. Defaults are offset 0, scale 10 and uniform process shocks of width 0.5. The table gives the internal quantities before that output scaling.

| Browser source | Original method | Update and plotted quantity |
| --- | --- | --- |
| Autoregressive time series | `AutoSeries::next` | Add an intercept, five weighted lagged values and a shock. Default weights are 0.5, 0.5, 0, 0, 0. Multiply the result by scale/4. The default has a unit root. |
| Lorenz attractor | `LorenzSeries::next` | Advance all three Lorenz coordinates by explicit Euler with a time step of 0.01 and an independent shock per coordinate. Defaults are σ = 10, ρ = 28 and β = 2.667. Plot the first coordinate times scale/20. |
| Driven pendulum | `PendulumSeries::next` | Advance angle and velocity in steps of 0.1. Acceleration is sin(angle) − 0.2 × velocity + 0.5 × cos(0.67 × time) by default. Add the shock to velocity. Plot angle times scale/20. |
| Thom map | `ThomSeries::next` | Apply a two-by-two matrix to the previous coordinates and add independent shocks. Carry forward each fractional part. Plot scale × sin(2πu), where u is the first updated coordinate. The implementation uses the historical constant 6.283185307 for 2π. |

Following `Process::run` and `Process::getY`, the first plotted value is already one update from the starting state. The browser emits both endpoints, joins adjacent ticks linearly and maps the time interval to [−1, 1]. A fixed source seed selects the innovations and the noise-dependent initial state. For zero process noise the Lorenz defaults start at the equilibrium at the origin. Measurement noise is drawn separately after acceptance.

The browser uses its portable seeded generator in place of the C library's platform-dependent `rand()`. The original Thom initializer wrote to a different pair of variables from those read on its first update. The restoration uses the two seeded initial coordinates for that update. The numerical fixtures compare the original methods and the browser under identical random draws, with this correction applied. [Fixture and sampling checks](../tests/source-generators.test.cjs) · [Browser trial](validation/viewer-iterations.md#recreate-a-source-and-measure-its-trajectory)

## Next steps for measurement and evaluation

Optional location error will need both true and recorded x positions. The next interpolation baseline will predict between adjacent training readings within an interior gap. A final evaluation after model selection will require an independent sample or readings reserved in advance. [Requirements](requirements.md#missing-data-exercise)

For the thesis comparison, keep coefficients at the required precision through evaluation. The historical solver sets working precision from the degree, while its back-substitution rounds individual coefficients according to separate settings. A reference calculation must specify both.

A C++ core compiled to WebAssembly is a candidate. Choose the implementation after it reproduces the [reference experiment](validation/reference-experiment.md) and its degree-100 timing has been measured on a student device.

## Source separation

The visible system boundary has radius 1. Source centers lie at radius 2/3 and sensors at 5/4. Both sets are evenly spaced. Rotating the sources by 22.5° keeps them off the sensor diameters for all supported counts. With one to four sources, students can select from one sensor up to three times the source count. Reducing the source count brings an oversized sensor array down to the new limit. The diagram and the mixing calculation use the same positions.

For a source a distance d from a sensor, the gain is 1/d, 1/d², or a straight line from gain 1 at the nearest possible distance (7/12) to gain 0 at the farthest (23/12). The viewer uses these gains directly. Sensors sample the same source realizations at the same times. The independent random stream for each sensor is keyed by its angle and the measurement seed. When counts share a location, such as the two opposite sensors in arrays of two, four or six, the reading there is identical on the same seed. The initial Gaussian standard deviation is 0.5. [Measurement and PCA](../web/separation-model.js) · [Geometry and replay checks](../tests/source-separation.test.cjs)

Pulse and Burst use one physical clock. The ten-second recording maps to x = 2t/10 − 1 for curve fitting. The source seed determines active and quiet durations and any irregular carrier. A separate stream handles paired blinks. A heartbeat sums signed Gaussian waves, and a blink uses a quick rise and slower recovery. A finite parabolic burst envelope multiplies a sinusoid or a sum of eight sinusoids with seeded frequencies and phases per event. The source is zero throughout each quiet interval. One-event and three-event previews use the same event times and retain the surrounding quiet. [Event generators](../web/event-sources.js) · [Shared source editor](../web/source-editor.js)

PCA centers each sensor column, diagonalizes its sample covariance matrix with symmetric Jacobi rotations and projects each time sample onto the sensor weights. A common scale protects the eigensolver on very small signals and preserves relative sensor amplitudes. Eigenvalues at numerical roundoff are reported as zero. The initial sign makes the largest-magnitude sensor weight positive. The comparison view can reverse that sign. Signed Pearson correlations use the same timestamps as the scores. A constant trace has undefined correlation, and an entirely constant recording has no variance shares. [Reference and reconstruction checks](../tests/source-separation.test.cjs)

## Project and interface responsibilities

The original project module owns the processes, distributions, samples, fitted models and selection methods, and performs the mathematics. The menu manages project files. The editor changes objects, and the plot lets students select and observe those same objects. Preserve these responsibilities in the browser. A numerical prototype can exercise the project directly, before either view exists. The original used XML across module boundaries and for persistence. The browser's internal interface and support for historical files can be decided separately. [Functional division](https://volker.nannen.com/work/mdl/manual/modules.html)

The original C++ application used Qt for portability and MAPM for decimal-digit floating-point control. In the manual’s section 3.4, a sample’s power sums form the polynomial normal equations. The solver reuses a triangularized system across degrees and rounds each coefficient during back-substitution. Record the working precision and the requested coefficient precision in decimal digits when comparing results. [Programming environment](https://volker.nannen.com/work/mdl/manual/environment.html)
