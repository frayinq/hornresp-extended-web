# Contributing to Hornresp Extended Web

## Development and testing

Run the web edition locally as described in the README. Use Node.js 22 or newer to run the JavaScript tests:

```sh
npm test
```

Solver-archive regression tests are in `scripts/*.test.py`.

- [Formatting contract](FORMAT-SYSTEM.md), [component catalog](format-catalog.html), and [graph standard](graph-standard.js) define the shared interface and graph behavior.
- Regenerate the bundled driver catalog from Hornresp driver text files with `node scripts/build-driver-catalog.mjs ./path/to/base-drivers ./path/to/additional-drivers`.
- After changing `solver.zip`, run `python scripts/generate-solver-catalog.py` and include the resulting `solver-catalog.js`. Use `--check` to verify it before release. The browser checks the archive fingerprint and falls back to the live solver catalog if the snapshot is missing or stale.

## Commit descriptions and review

Use a concise, specific commit title. The repository bot routes reviews using each commit's significance and testing evidence. For a substantive change, include:

```text
Add group delay to response graphs

What: Plot group delay from unwrapped phase.
Why: Make timing differences easier to compare.
How to test: Open a horn record and enable Group delay.
Testing: Describe the tests actually run and their results.
Significance: Medium
```

The critical bot fields are `Testing:` and `Significance:`. Describe actual tests, results, and any important checks that were not run. Choose exactly one significance value:

- **Low:** routine bug fixes, minor formatting, or documentation changes with verified testing evidence.
- **Medium:** meaningful changes to the interface, behavior, or workflow.
- **High:** substantial features, solver or geometry changes, or other high-impact changes.

Medium and High changes require review. Low changes may skip routine review when appropriate testing evidence is present. Missing significance is unclassified, not approved. Do not classify a change Low simply to bypass review or rewrite published history solely to amend the commit description.
