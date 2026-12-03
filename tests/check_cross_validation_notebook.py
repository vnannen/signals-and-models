"""Run the five-fold lesson at two noise levels and check the independent browser results."""
import json
from math import isclose
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient

LESSON = Path(__file__).resolve().parents[1] / "classroom/five-fold-model-selection.ipynb"


def check(scale, expected_folds, degree, validation_error, test_error):
    book = nbformat.read(LESSON, as_version=4)
    nbformat.validate(book)
    first_code = next(cell for cell in book.cells if cell.cell_type == "code")
    assert first_code.id == "check-packages"
    settings = next(cell for cell in book.cells if cell.id == "settings")
    settings.source += f"\nnoise_scale = {scale}"
    book.cells.append(nbformat.v4.new_code_cell("""import json
indices = [int(i) for fold in folds for i in fold.index]
assert len(indices) == len(set(indices)) == len(training) == 70
assert set(indices) == set(training.index) and set(indices).isdisjoint(final_test.index)
assert len(final_test) == 30 and all(len(fold) == 14 for fold in folds)
print(json.dumps([fold_mse.idxmin().tolist(), chosen_degree, float(mean_cv.loc[chosen_degree]), final_test_mse]))"""))
    with TemporaryDirectory() as work:
        NotebookClient(book, kernel_name="python3", timeout=90).execute(cwd=work)
    rounds, chosen, score, final_score = json.loads(book.cells[-1].outputs[-1].text)
    assert rounds == expected_folds and chosen == degree
    assert isclose(score, validation_error, rel_tol=1e-8)
    assert isclose(final_score, test_error, rel_tol=1e-8)
    assert "Ready to run" in first_code.outputs[0].text
    print(f"Gaussian noise {scale}, degree {chosen}, mean validation MSE {score:.5f}, final test MSE {final_score:.5f}")


if __name__ == "__main__":
    check(0.2, [5, 7, 7, 7, 7], 7, 0.06135207225808481, 0.06810882323684754)
    check(0.5, [5, 7, 4, 7, 7], 5, 0.27497948460348837, 0.6679376195628758)
