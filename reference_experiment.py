"""Run and verify the hand-calculated polynomial experiment."""

from fractions import Fraction
from typing import NamedTuple, Sequence, Union

Rational = Union[int, Fraction]
Point = tuple[Rational, Rational]
Polynomial = tuple[Fraction, ...]


def fit_polynomial(training: Sequence[Point], degree: int) -> Polynomial:
    """Fit least squares in the monomial basis using exact rational arithmetic."""
    if degree < 0:
        raise ValueError("Degree must be nonnegative.")
    width = degree + 1
    if len({x for x, _ in training}) < width:
        raise ValueError(f"Degree {degree} needs at least {width} distinct training x values.")

    points = [(Fraction(x), Fraction(y)) for x, y in training]
    moments = [sum(x**power for x, _ in points) for power in range(2 * degree + 1)]
    matrix = [
        moments[row : row + width] + [sum(y * x**row for x, y in points)]
        for row in range(width)
    ]

    # With distinct x values sufficient for this degree, the normal matrix
    # is positive definite and elimination has nonzero pivots.
    for pivot in range(width):
        for row in range(pivot + 1, width):
            factor = matrix[row][pivot] / matrix[pivot][pivot]
            for column in range(pivot, width + 1):
                matrix[row][column] -= factor * matrix[pivot][column]

    coefficients = [Fraction(0)] * width
    for row in reversed(range(width)):
        higher_terms = sum(
            matrix[row][column] * coefficients[column]
            for column in range(row + 1, width)
        )
        coefficients[row] = (matrix[row][-1] - higher_terms) / matrix[row][row]
    return tuple(coefficients)


def predict(coefficients: Polynomial, x: Rational) -> Fraction:
    value = Fraction(0)
    for coefficient in reversed(coefficients):
        value = value * x + coefficient
    return value


def mean_squared_error(coefficients: Polynomial, sample: Sequence[Point]) -> Fraction:
    if not sample:
        raise ValueError("Mean squared error requires at least one observation.")
    return sum((y - predict(coefficients, x)) ** 2 for x, y in sample) / len(sample)


class FitResult(NamedTuple):
    coefficients: Polynomial
    test_predictions: tuple[Fraction, ...]
    training_mse: Fraction
    test_mse: Fraction


def run_experiment(training: Sequence[Point], test: Sequence[Point]) -> list[FitResult]:
    results = []
    for degree in range(3):
        coefficients = fit_polynomial(training, degree)
        results.append(
            FitResult(
                coefficients,
                tuple(predict(coefficients, x) for x, _ in test),
                mean_squared_error(coefficients, training),
                mean_squared_error(coefficients, test),
            )
        )
    return results


def main() -> None:
    training = ((-1, 3), (0, 0), (1, 3))
    original = run_experiment(training, ((-2, 12), (2, 12)))
    revised = run_experiment(training, ((-2, 2), (2, 2)))
    expected = (
        # Coefficients (constant first), held-out predictions, training MSE, test MSEs
        ((2,), (2, 2), 2, 100, 0),
        ((2, 0), (2, 2), 2, 100, 0),
        ((0, 0, 3), (12, 12), 0, 0, 100),
    )

    print("Degree  Train MSE  Test MSE (y=12)  Test MSE (y=2)")
    for degree, (first, second, known) in enumerate(zip(original, revised, expected)):
        coefficients, predictions, train_mse, first_mse, second_mse = known
        if first != (coefficients, predictions, train_mse, first_mse):
            raise AssertionError(f"Degree {degree}, original test sample: {first}")
        if second != (coefficients, predictions, train_mse, second_mse):
            raise AssertionError(f"Degree {degree}, revised test sample: {second}")
        print(
            f"{degree:>6}  {str(first.training_mse):>9}  "
            f"{str(first.test_mse):>15}  {str(second.test_mse):>14}"
        )

    print("All exact coefficient, prediction, and error checks passed.")


if __name__ == "__main__":
    main()
