# Statistical Data Viewer

## Purpose

After feature engineering, the modeling question is which candidate will predict new observations most accurately. Students compare polynomial degrees on the same training and test samples and use both errors to explain their conclusions.

In this browser restoration of Volker Nannen’s Statistical Data Viewer, students choose a source preset, sample x positions, add y noise, and partition the resulting observations. They can fit different models to the same training points and reveal their errors on the same held-out points. The next exercise will let students design a source and investigate missing readings. [Development roadmap](ROADMAP.md)

## Open the viewer

Open `index.html` in Chrome. The page starts with a seeded experiment and a sweep through degree 12. Select **Reveal test results** to compare the errors. Click a point on the error graph or a degree in the error table to inspect that fit. Change the source, sampling, noise or split, then select **Generate data** before fitting again.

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
