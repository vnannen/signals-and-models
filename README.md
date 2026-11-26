# Statistical Data Viewer

## Purpose

After feature engineering, the modeling question is which candidate will predict new observations most accurately. Students compare polynomial degrees on the same training and test samples and use both errors to explain their conclusions.

Students design a data-generating process, choose where to sample it along x and how much measurement noise to add along y, and draw separate training and test samples. They fit a polynomial to the training data and measure its error on each sample. If a higher-degree polynomial fits the observations more closely, will it predict new observations more accurately? This browser-based restoration of Volker Nannen’s Statistical Data Viewer will let a class investigate that question using the same samples and compare their conclusions.

## Open the viewer

Open `index.html` in Chrome. The page starts with a seeded experiment and a sweep through degree 12. Select **Reveal test results** to compare the errors. Click a point on the error graph or a degree in the error table to inspect that fit. Change the source, sampling, noise or split, then select **Generate data** before fitting again.

To serve the same page locally, run `python3 -m http.server 8765 --bind 127.0.0.1` from this directory and open [the local viewer](http://127.0.0.1:8765/). Keep that terminal command running while using the localhost URL.

The prototype runs the fit in a browser worker using BigInt fixed-point arithmetic. The historical slides remain the reference for the MAPM comparison.

| To find | Read |
| --- | --- |
| Who uses the viewer and what counts as success | [Requirements](docs/requirements.md) |
| What to demonstrate next | [Roadmap](ROADMAP.md) |
| How a fit reaches the screen | [Architecture sketch](docs/architecture.md) |
| What to compare and under which conditions | [Reference experiment](docs/validation/reference-experiment.md) |
| Why we made a decision | [Project journal](docs/project-journal.md) |

## Run the reference exercise

From this directory, run the following command with Python 3.9 or newer. It prints the training and test mean squared errors and checks the fitted coefficients and predictions against the hand calculation.

```sh
python3 reference_experiment.py
```

Run the browser model checks with `node --test tests/browser-model.test.cjs`.
