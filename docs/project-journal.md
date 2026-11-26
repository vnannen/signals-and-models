# Project journal

## 26 November 2026 — Choosing the first checkpoint

The slides give us a user task and published errors. A visually similar curve could still conceal a numerical error. We chose to write down the inputs and expected outputs for a hand-checkable case before selecting a browser arithmetic library. It will check fitting, sample separation and error reporting. The historical degree-100 case must separately test numerical fidelity.

At the next checkpoint, record the prediction, observation, and decision it changed. Keep settings and measurements in the [validation record](validation/reference-experiment.md).

## 26 November 2026 — Checking the first fit

The command-line reference reproduced the hand-calculated coefficients, predictions and errors for the constant, linear and quadratic fits. Replacing only the test responses reversed the test-error ranking. We used Python's exact rational arithmetic so we could check equality on this small case. The historical decimal rounding behavior needs its own comparison. [Results and procedure](validation/reference-experiment.md#first-coding-checkpoint)
