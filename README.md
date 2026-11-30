# Statistical Data Viewer

## Purpose

After feature engineering, the modeling question is which candidate will predict new observations most accurately. Students compare polynomial degrees on the same training and test samples and use both errors to explain their conclusions.

In this browser restoration of Volker Nannen’s Statistical Data Viewer, students design a clean source curve, measure it, split the observations, then fit a model. They can compare predictions for held-out readings with recovery of the underlying curve where no measurements were taken. [Development roadmap](ROADMAP.md)

## Open the viewer

Open `index.html` in Chrome, keeping the `web` folder beside it. The first page lets you design a clean source.

1. Choose a **Source family**. For a polynomial, sine waves or steps, set the degree, number of frequencies or number of jumps. Click **Randomize parameters** for an example at that complexity, or edit the values yourself. Enter an optional source seed to repeat a draw. For a time series, choose the generator and its settings. Watch the curve on [−1, 1] and check the three values beneath it.
2. Select **Use this source**. Under **Missing data**, choose full coverage, missing edges, one large center gap, three smaller gaps or ten very small gaps. Each gap pattern leaves the same 25% of the x range empty. Choose the observation count and y noise. **Generate data** draws all requested readings outside the hatched gaps. Each click draws and displays a fresh seed of at most six digits. To repeat a sample, open **Use a specific seed**, enter the displayed seed and choose **Generate with this seed** with the same source and settings.
3. Use **Split the measurements** to assign existing readings to training and test. Choose **Random split** and a test percentage, or **Select an x-region** and drag across the plot or enter its two x limits. Choose **Apply split**. Training readings remain visible. Short marks on the x axis locate the held-out readings. Changing the split reuses every measured value.
4. Choose a model family and fit one model or sweep its complexity. **Reveal test results** shows the held-out readings and their errors. **Reveal source in gaps** independently shows the clean curve in the hatched regions and, after a fit, its recovery error there. Click the error graph or table to inspect a fit. **Include full fit in y range** shows predictions that continue beyond the plot.

Try a random split and a regional split on the same large sample, fitting the same model each time. **Same model, two splits** compares both scores and the median x distance from a test point to its nearest training point. A random split of dense data often leaves a close neighbor for each test reading. Holding out an entire interval tests prediction across a wider distance.

**Edit source** reopens your parameters. **Keep current experiment** returns to the measurements and fits. Accepting a changed source starts a fresh experiment. Source settings are held for the current page session.

Random polynomials use Chebyshev terms so that several coefficients can shape the curve across the interval, including its middle. Choose **Powers of x** to enter a familiar formula. Sine draws use separated frequencies, comparable amplitudes and independent phases. For a step function, each row adds its signed change at the specified x. Drawing two or more jumps gives a mix of large and small changes.

The **Driven pendulum**, **Thom map**, **Lorenz attractor** and **Autoregressive time series** reproduce the update rules from the original viewer. The horizontal axis follows time from the first update to the last. **New realization** changes the source seed and keeps the parameters. After **Use this source**, new measurements sample the same trajectory, including its original random pushes. The measurement seed controls where you observe it and which measurement errors you draw.

For a quick demonstration, choose **Open worked example** on the opening page. It uses the original two-wave source, seed 23 and a polynomial sweep through degree 12. Reveal test results and compare degrees 7 and 12.

Choose **Natural cubic spline**, **Trigonometric regression**, or **Regression tree** under Model family. Fit one model or sweep the family’s complexity. The comparison table keeps the selected fits on the current split, including different periods for trigonometric regression. The natural spline continues as a straight line past each training boundary. Its maximum number of interior knots is the number of distinct training x values minus two.

Open **Time-series forecasting** to generate an evenly spaced AR or ARMA series. AR(1), ARMA(1,1), the training mean, and the last value all forecast the same future block. Click a model in the table to see its forecast and reveal the test observations to compare errors. The AR and ARMA prototype uses a bounded search over conditional sum of squares with an initial residual of zero.

For observed data, select **CSV file** in the forecast exercise. Use a two-column `date,value` file with ISO dates or timestamps, numeric values, and regular spacing. The file is read in the browser. Choose how many steps to train and test on. With a seasonal cycle of 24 steps for hourly data, **Repeat last cycle** copies yesterday’s sequence and **Seasonal average** averages each hour across the training days. Use 168 steps for a weekly cycle.

To serve the same page locally, run `python3 -m http.server 8765 --bind 127.0.0.1` from this directory and open [the local viewer](http://127.0.0.1:8765/). Keep that terminal command running while using the localhost URL.

Polynomial fits run in a browser worker using BigInt fixed-point arithmetic. The other families use double precision. The historical slides remain the reference for the MAPM comparison.

## Project documentation

| To find | Read |
| --- | --- |
| Who uses the viewer and what counts as success | [Requirements](docs/requirements.md) |
| Which student capability comes next | [Development roadmap](ROADMAP.md) |
| How the current app works and where the next lesson changes it | [Architecture](docs/architecture.md) |
| How to reproduce a browser trial or verify a calculation | [Browser trial log](docs/validation/viewer-iterations.md) · [Reference experiment](docs/validation/reference-experiment.md) |
| What experiments have shown and which scientific questions are open | [Scientific journal](docs/scientific-journal.md) · [Technical roadmap](docs/technical-roadmap.md) |
| Why a requirement, design or priority changed | [Project journal](docs/project-journal.md) |
| What to record with a change or at a tested checkpoint | [Commit playbook](docs/commit-playbook.md) · [Milestone playbook](docs/milestone-playbook.md) |

## Run the reference exercise

From this directory, run the following command with Python 3.9 or newer. It prints the training and test mean squared errors and checks the fitted coefficients and predictions against the hand calculation.

```sh
python3 reference_experiment.py
```

Run the browser model checks with `node --test tests/*.test.cjs`.
