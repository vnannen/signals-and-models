# Technical roadmap

The [development roadmap](../ROADMAP.md) orders student-facing capabilities. This page holds open investigations and the evidence that could settle them.

## How closely does the browser reproduce the thesis fits?

The browser passes an exact small example and a degree-100 fit to a cubic on exactly representable inputs. The thesis also varied coefficient precision during back-substitution. Recover the original 300 training and 3,000 test coordinates if available, or identify a fixed reconstruction. Compare predictions and both errors at degrees 6, 17, 43 and 100 under stated working precision, per-coefficient rounding and tolerances. Use the result to decide which arithmetic and rounding choices the restoration needs. [Reference protocol](validation/reference-experiment.md#historical-classroom-case)

## How does sampling coverage affect model rankings inside a gap?

For one accepted source, hold the observed data, mask and candidate fits fixed. Score predictions at the hidden measurement positions and score recovery on an evenly spaced clean grid in the same band. Also evaluate the clean source at the hidden positions. This separates the effect of changing the target from the effect of changing where the score is measured. Repeat with clustered coverage. Record the locations, rankings and which conclusions depend on the sampling design. [First observation](scientific-journal.md#30-november-2026--what-is-the-error-of-the-true-source)
