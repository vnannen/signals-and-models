"""Replay exported notebook cells and compare them with the original JavaScript experiment."""

from contextlib import redirect_stdout
from importlib.util import find_spec
import io
import json
from pathlib import Path
import subprocess
from unittest.mock import patch

import matplotlib
import nbformat
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = r"""
const assert = require('node:assert/strict');
const model = require('./web/model.js').createModel();
const {build} = require('./web/curve-notebook.js');
const {medianOutliers} = require('./web/score-view.js');
const base = require('./classroom/cauchy-curve.json');
function scenario(name, source, measurement, mask, split, fit, selected) {
  const recipe = {...base, version: 2, exercise: mask ? 'missing-data' : 'curve-fitting',
    source, measurement: {...base.measurement, ...measurement}, ...(mask ? {missingData: mask} : {}),
    split, model: {...base.model, ...fit}, view: {...base.view, selectedLevel: selected}};
  function draw(seed, holdoutSeed, requested) {
    const obs = model.measure({...recipe.measurement, seed, source}).observations;
    const ids = new Map(obs.map((point, i) => [point, i]));
    const avail = model.applyMissingData(obs, mask?.pattern ?? 'none', mask?.percent ?? 0);
    const parts = model.splitObservations(avail.observations, {split:split.method, seed:holdoutSeed,
      band:[split.from,split.to], fraction:split.testPercent});
    const retained = medianOutliers(parts.training, recipe.model.ignoreOutliers ? recipe.model.outlierPercent : 0).retained;
    const max = Math.min(recipe.model.maximum, new Set(retained.map(p => p[0])).size - 1);
    const degrees = requested ?? Array.from({length:max + 1}, (_, i) => i);
    const targets = model.gapReference(source, mask ? avail.regions : [[-1,1]]);
    const scores = {};
    if (!degrees.length || Math.max(...degrees) > max) return {scores};
    model.fitModels({training:retained, test:parts.test, gapTargets:targets, degrees}, row => {
      scores[row.degree] = [row.trainingMse, row.testMse, row.gapMse];
    });
    const indexes = points => points.map(p => ids.get(p));
    return {obs, regions:avail.regions, available:indexes(avail.observations), train:indexes(parts.training),
      test:indexes(parts.test), retained:indexes(retained), scores, max};
  }
  const seed = recipe.measurement.seed;
  const first = draw(seed, split.seed ?? seed);
  const focus = selected ?? first.max;
  const baseline = Math.min(5, first.max);
  const compare = focus === baseline ? Math.floor(focus / 2) : baseline;
  const degrees = [...new Set([focus,compare])];
  const nextSeed = (seed + 1) % 1000000;
  const next = draw(nextSeed, split.fixedSeed ? split.seed : nextSeed, degrees);
  return {name,book:build(recipe), ...first, next:next.scores};
}
const sine = model.sourcePreset('sine'), step = model.sourcePreset('step');
const fixed = {method:'random', testPercent:30, seed:0, fixedSeed:true};
const holdout = {method:'region', from:-.22, to:.42};
console.log(JSON.stringify([
  scenario('shared Cauchy',base.source,{},null,base.split,{},7),
  scenario('opening sine',sine,{noise:'gaussian',seed:0},null,{...fixed,fixedSeed:false,seed:71},{ignoreOutliers:false},null),
  scenario('center gap',sine,{noise:'gaussian',seed:42},{pattern:'center',percent:10},fixed,{},5),
  scenario('three gaps and regional holdout',model.sourcePreset('polynomial'),{noise:'exponential'},
    {pattern:'three',percent:18},holdout,{},6),
  scenario('edges and ten holdouts',model.originalSourcePreset('polynomial'),{noise:'uniform',seed:999999},
    {pattern:'edges',percent:14},{method:'ten',testPercent:22},{maximum:12},0),
  scenario('ten gaps and three holdouts',step,{noise:'none'},
    {pattern:'ten',percent:19},{method:'three',testPercent:35},{maximum:10},4),
  scenario('degree 100',step,{noise:'none',count:220},null,fixed,{maximum:100,ignoreOutliers:false},100),
  scenario('small training set',step,{noise:'none',count:10},null,{...fixed,testPercent:70},
    {maximum:20,ignoreOutliers:false},null),
  scenario('no gap or test readings',step,{noise:'none'},{pattern:'none',percent:10},
    {method:'region',from:0.99999,to:1},{maximum:4,ignoreOutliers:false},2),
]));
assert.throws(() => build({...base,source:model.sourcePreset('pulse')}),/supports/);
assert.throws(() => build({...base,model:{...base.model,family:'spline'}}),/supports/);
"""


def check_missing_packages(book, required):
    first = next(cell for cell in book.cells if cell.cell_type == "code")
    assert first.id == "check-packages"
    for missing in [["pandas"], required]:
        def locate(name):
            return None if name in missing else find_spec(name)

        with patch("importlib.util.find_spec", side_effect=locate):
            try:
                exec(compile(first.source, first.id, "exec"), {})
            except ModuleNotFoundError as error:
                assert "%pip install " + " ".join(missing) in str(error).splitlines()
            else:
                raise AssertionError(f"Missing packages went undetected: {missing}")


def compare(case):
    book = nbformat.from_dict(case["book"])
    nbformat.validate(book)
    assert [cell.id for cell in book.cells if cell.cell_type == 'code'][:2] == ['check-packages', 'settings']
    env = {}
    with redirect_stdout(io.StringIO()), patch("IPython.display.display"), \
            patch("matplotlib.pyplot.show", side_effect=lambda: plt.close("all")):
        for cell in book.cells:
            if cell.cell_type == "code":
                assert cell.outputs == [] and cell.execution_count is None
                exec(compile(cell.source, cell.id, "exec"), env)
                if cell.id == "settings":
                    env["repeat_draws"] = 1

    np.testing.assert_array_equal(env["measurements"].x, np.array(case["obs"])[:, 0])
    np.testing.assert_allclose(env["measurements"].y, np.array(case["obs"])[:, 1], rtol=2e-14, atol=1e-14)
    np.testing.assert_array_equal(env["missing_regions"], case["regions"])
    for frame, key in [("available", "available"), ("training", "train"), ("test", "test"), ("retained", "retained")]:
        assert env[frame].index.tolist() == case[key], (case["name"], frame)
    target = np.array(list(case["scores"].values()), dtype=float)
    np.testing.assert_allclose(env["scores"].to_numpy(), target, rtol=1e-8, atol=1e-12, equal_nan=True)
    for row in env["trials"].itertuples():
        np.testing.assert_allclose(row.test_mse, case["next"][str(row.degree)][1], rtol=1e-8, atol=1e-12)
    if env["test"].size and all(triple[1] is not None for triple in case["next"].values()):
        assert len(env["trials"]) == len(case["next"]), case["name"]
    print(f'{case["name"]}: {len(env["retained"])} fitted, {len(env["test"])} test, degrees 0–{case["max"]}')


if __name__ == "__main__":
    output = subprocess.check_output(["node", "-e", REFERENCE], cwd=ROOT, text=True)
    cases = json.loads(output)
    required = ["numpy", "pandas", "matplotlib"]
    check_missing_packages(nbformat.read(ROOT / "web/one-sample-many-samples.ipynb", as_version=4), required)
    check_missing_packages(nbformat.from_dict(cases[0]["book"]), required + ["IPython"])
    for case in cases:
        compare(case)
