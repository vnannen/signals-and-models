# Statistical Data Viewer

## Purpose

After feature engineering, the modeling question is which candidate will predict new observations most accurately. Students compare polynomial degrees on the same training and test samples and use both errors to explain their conclusions.

Students design a data-generating process, choose where to sample it along x and how much measurement noise to add along y, and draw separate training and test samples. They fit a polynomial to the training data and measure its error on each sample. If a higher-degree polynomial fits the observations more closely, will it predict new observations more accurately? This browser-based restoration of Volker Nannen’s Statistical Data Viewer will let a class investigate that question using the same samples and compare their conclusions.

## Project status

Planning the first browser experiment. The historical baseline is the training and test error demonstration on slides 9–15 of *The Paradox of Overfitting*.

| To find | Read |
| --- | --- |
| Who uses the viewer and what counts as success | [Requirements](docs/requirements.md) |
| What to demonstrate next | [Roadmap](ROADMAP.md) |
| How a fit reaches the screen | [Architecture sketch](docs/architecture.md) |
| What to compare and under which conditions | [Reference experiment](docs/validation/reference-experiment.md) |
| Why we made a decision | [Project journal](docs/project-journal.md) |
