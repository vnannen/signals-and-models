"""Compare the runnable student notebook with the viewer's seeded measurements and fits."""

from base64 import b64encode
import json
from pathlib import Path
import subprocess
from unittest.mock import patch

import matplotlib
import numpy as np

matplotlib.use("Agg")
ROOT = Path(__file__).resolve().parents[1]


def main():
    notebook = (ROOT / "web/one-sample-many-samples.ipynb").read_bytes()
    download = "data:application/octet-stream;base64," + b64encode(notebook).decode("ascii")
    assert download in (ROOT / "worked-notebook.html").read_text(), "Refresh the browser worksheet after editing the notebook."
    book = json.loads(notebook)
    lesson = {}
    with patch("matplotlib.pyplot.show"):
        for cell in book["cells"]:
            if cell["cell_type"] == "code":
                exec(compile("".join(cell["source"]), cell["id"], "exec"), lesson)

    reference = r"""
const model = require('./web/model.js').createModel();
const settings = { source: model.originalSourcePreset('sine'), count: 80, noise: 'gaussian', scale: 0.2 };
const seeds = [23, ...Array.from({ length: 50 }, (_, i) => 1000 + i)];
const records = [];
for (const seed of seeds) {
  const { observations } = model.measure({ ...settings, seed });
  for (const mask of seed === 23 ? ['none', 'center'] : ['none']) {
    const available = model.applyMissingData(observations, mask).observations;
    const { training, test } = model.splitObservations(available, { seed, split: 'random', fraction: 30 });
    const scores = [];
    model.fitModels({ training, test, degrees: [7, 12] }, fit => scores.push([fit.trainingMse, fit.testMse]));
    records.push({ seed, mask, observations, training: training.map(p => observations.indexOf(p)),
                   test: test.map(p => observations.indexOf(p)), scores });
  }
}
process.stdout.write(JSON.stringify(records));
"""
    browser = subprocess.run(["node", "-e", reference], cwd=ROOT, capture_output=True, text=True, check=True)
    trials = lesson["trials"].set_index(["seed", "degree"])
    assert set(lesson["paired"].index) == set(range(1000, 1050))
    for row in json.loads(browser.stdout):
        seed = row["seed"]
        readings = lesson["measure"](seed, 80, 0.2)
        np.testing.assert_array_equal(readings["x"], np.array(row["observations"])[:, 0])
        np.testing.assert_allclose(readings["y"], np.array(row["observations"])[:, 1], rtol=0, atol=2e-14)
        missing_percent = 10 if row["mask"] == "center" else 0
        available = lesson["available_readings"](readings, missing_percent)
        train, test = lesson["split_readings"](available, seed, 0.30)
        assert train.index.tolist() == row["training"] and test.index.tolist() == row["test"]
        if missing_percent:
            fits = lesson["fit_polynomials"](train, (7, 12))
            actual = [[lesson["mse"](fit, sample) for sample in (train, test)] for fit in fits.values()]
        elif seed == 23:
            actual = lesson["scores"].loc[[7, 12], ["train_mse", "test_mse"]]
        else:
            actual = trials.loc[seed].loc[[7, 12], ["train_mse", "test_mse"]]
        np.testing.assert_allclose(actual, row["scores"], rtol=1e-8, atol=1e-11)
    print("Notebook and viewer agree on seed 23, its center gap and all 50 fresh datasets.")


if __name__ == "__main__":
    main()
