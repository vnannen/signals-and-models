# Commit playbook

Use this checklist for each Signals & Models commit. A milestone also uses the [milestone playbook](milestone-playbook.md).

- [ ] Keep one change together with the checks and instructions someone needs to try it. For a noise change, for example, hold the source, seed and split fixed and check which observations change.
- [ ] Run the relevant check. For browser behavior, try the affected control from the student page. For a numerical change, keep a repeatable case with an expected result. Record the conditions and any limit that affects how someone should interpret the result.
- [ ] Put a consequential finding where the next person will look. The README lists the purpose of each document. [Document map](../README.md#project-documentation)
- [ ] Review the staged changes and file list in the intended repository. Keep course-only data, pilot feedback and personal notes in the private admin repository. Use a commit subject that names the change.

## Between milestones

Update the README immediately when a change affects what a student clicks. Update requirements when an outcome or acceptance criterion has been agreed. For an ordinary fix, the commit and its test are usually sufficient.

A design discussion can establish a requirement before implementation starts. Record the agreed outcome and an acceptance check in the requirements, put the reason in the project journal when it changes the design, and link open alternatives to the technical roadmap. Mark planned work clearly. The browser trial log records what someone has actually run.

Record an unexpected result with the trial that produced it. Use the scientific journal for an observation about data or models, and the project journal for a decision that changes the design or the way we work. A short “Docs to revisit” line can name an open question, the relevant section and the evidence that would settle it. At the next milestone, review those notes together. [Scientific journal](scientific-journal.md) · [Project journal](project-journal.md) · [Browser trial log](validation/viewer-iterations.md)

For example, a center sampling gap can leave zero measured responses to score. The trial log records the settings and the visible behavior. The requirements describe what a student should still be able to learn by fitting the available data.
