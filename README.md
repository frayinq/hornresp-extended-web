# Hornresp Extended Web

**Design, explore, and compare loudspeaker enclosures in your browser.**

[Open Hornresp Extended](https://frayinq.github.io/hornresp-extended-web/) · [Fray preview](https://frayinq.github.io/hornresp-extended-web/preview/fray/) · [Aaron preview](https://frayinq.github.io/hornresp-extended-web/preview/aaron/)

Hornresp Extended builds on the familiar Hornresp approach to acoustic modeling while expanding the geometry, controls, and ways to examine your design. Explore more complex enclosures without losing sight of the relationship between their dimensions, driver, and response.

## Design around the enclosure

- Model sealed, vented, and bandpass systems, multi-section and tapped horns, compound horns, and Paraflex arrangements.
- Start from a built-in sixth-order series bandpass or tapped-horn example, or choose a topology in **File → New**.
- Switch between the classic acoustic schematic and the experimental dimensional enclosure view.
- Work with driver, enclosure, and signal settings in separate tabs. Configure supported multiple-driver and isobaric arrangements, filters, EQ, and delay.

The goal is to make enclosure experimentation feel connected: change a parameter, understand how the geometry relates to it, and see the effects across the response graphs. Familiar Hornresp terminology stays useful while extended designs and controls give you more room to experiment.

## Understand the response

Compare SPL, excursion, electrical impedance, particle velocity, nominal-load power estimates, real electrical input, radiated acoustic power, efficiency, acoustic phase, group delay, and acoustical impedance. Maximum SPL estimates show where driver excursion, rated power, or amplifier voltage limits the predicted linear output.

Use **Compare** to overlay open records, adjust drive limits under **Signal & Power**, and export supported response data as CSV for further analysis.

## Drivers and records

Open **Driver → Paste Driver from Database** to browse 95 bundled presets. Import Hornresp driver text files, create local presets, and check the parameters against your actual driver and wiring.

Save complete designs with **File → Save As** as `.hrgui.json` projects. Stock Hornresp text records can be exchanged when the layout and settings are representable in that format; project JSON preserves extended geometry and signal settings.

Local records, presets, and preferences are stored in your browser and separately for each site address. Export anything you want to keep before clearing site data.

## Release and previews

Main is the published release. Fray and Aaron are separate development previews. Aaron currently includes semi-inductance simulation with automatic activation for compatible driver data and SLE database badges, plus an optional experimental port-compression limit. Main and Fray preserve semi-inductance parameters during file exchange. Preview features and terminology may differ from the published release.

## Room EQ Wizard

Right-click a supported SPL, acoustic phase, or electrical impedance graph and choose **Open in REW**. Use [REW 5.40 or newer](https://www.roomeqwizard.com/help/help/html/api.html) with its API enabled on local port 4735. Allow local network access if prompted. Acoustic phase is paired with simulated SPL.

## Run locally

This is the HTML/JavaScript web edition, not a Windows installer. Download or clone the repository, open a terminal in the folder containing `index.html` and `solver.zip`, and run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py` instead of `python` if needed. Open [http://localhost:8000](http://localhost:8000). The application must be served over HTTP.

The bundled Python solver runs locally in a browser worker through Pyodide 0.27.7. The web build loads the runtime from jsDelivr; a complete `vendor/` bundle can be used offline. Designs and driver presets are not sent to a simulation server.

## Development

Run `npm test` with Node.js 22 or newer. Solver-archive regression tests are in `scripts/*.test.py`. To regenerate the bundled driver catalog from Hornresp driver text files:

```sh
node scripts/build-driver-catalog.mjs ./path/to/base-drivers ./path/to/additional-drivers
```

The optional early-start editor catalog is generated from the solver archive. After replacing `solver.zip`, run `python scripts/generate-solver-catalog.py` (or `py` on Windows) and include the resulting `solver-catalog.js`. The browser verifies its archive fingerprint and falls back to the live Python catalog if it is missing or stale. Use `--check` to verify the snapshot before release.

### Commit descriptions

Use a specific subject and short, consistent fields for each logical change, so the review feed can display clear, useful summaries on either contributor branch:

```text
Add group delay to response graphs

What: Plot group delay from unwrapped phase.
Why: Make timing differences easier to compare.
How to test: Open a horn record and enable Group delay.
Testing: Describe the tests actually run.
```

Keep each field to one useful sentence. Include Testing or Evidence only when verified; leave implementation detail in the code or a longer commit explanation when necessary. Do not rewrite published commits solely to change their descriptions.

Based on [Robin Christ's Python reconstruction of Hornresp](https://github.com/robinchrist/hornresp). This is an unofficial project, not affiliated with the original Hornresp author. The Pyodide license is available in [`vendor/LICENSE`](vendor/LICENSE).
