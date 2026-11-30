# Milestone playbook

A milestone is a version someone can try, with evidence for a named capability. Use the [commit playbook](commit-playbook.md) as well. The [browser model comparison](validation/viewer-iterations.md#browser-model-comparison) is the first worked example.

## 1. Name the task

- [ ] State who can now do what, from which starting page, and what result would demonstrate it. Choose the reference input and comparison before testing.
- [ ] Fix what that task needs. Give independent improvements and open scientific questions a place on the appropriate roadmap. Name the next capability a student should be able to try.

## 2. Verify the version students will open

- [ ] Identify the exact app source and the entry point used for the trial. The static viewer runs directly from its HTML and `web/` files. A clean export of a full Git revision identifies the tested app. If packaging is introduced, also record the build that was opened.
- [ ] Repeat the task using the README. Record the browser, date, who tried it, the expected result and what was observed. Distinguish an automated check, a browser walkthrough and an instructor or student pilot.
- [ ] Run `node --test tests/*.test.cjs` and `python3 reference_experiment.py` for a modeling milestone. Pick evidence appropriate to the claim. For example, changing only the held-out responses should change a score while preserving the fitted curve.

## 3. Reconcile the documents

- [ ] Read the commits and trial notes since the previous milestone, including any “Docs to revisit” entries. Identify what was confirmed, which assumption changed and which question is still open.
- [ ] Put each settled decision in its home. The requirements define success, the architecture describes the implementation, and the README explains current use. The roadmap orders deliverables. The technical roadmap holds investigations, the scientific journal records observations and the project journal explains decisions. Link to the validation case for the procedure and results. [Document map](../README.md#project-documentation)
- [ ] In the journal or trial record, link each consequential finding to its disposition. A superseded assumption and the reason it changed are worth keeping.

## 4. Leave a reproducible example

- [ ] Record the source, seed, sampling and noise settings, split or forecast cutoff, model settings, expected counts and scores. Identify the score's target and which observations were available during fitting and selection.
- [ ] For a visual result, save a representative screenshot with the settings that recreate it. For a numerical result, give a fixture or comparison another implementation can check. Put shareable evidence in `docs/validation/`. Keep restricted course extracts, identifiable feedback and instructor logistics in the separate admin repository.

## 5. Close the milestone in Git

- [ ] Commit the public evidence and updated documents together. Name the capability in the subject, for example “Record the browser model comparison milestone”. Include the full tested app source revision in the message. For a documentation-only milestone, verify that the HTML and `web/` files match that revision.
- [ ] Obtain the new public commit ID with `git rev-parse HEAD`. Record it in the private checkpoint notes and make a separate admin commit. Include **both full IDs** in that message, one for the public milestone and one for the tested app. This lets an instructor recover the exact exercise from the private record.
- [ ] Verify the pair with `git log -1 --format=%B` in each repository. Check that the public commit contains the intended evidence and that the roadmap names the next milestone.
