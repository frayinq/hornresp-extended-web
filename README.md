# Hornresp Extended Web

**Design, explore, and compare loudspeaker enclosures in your browser.**

[Open Hornresp Extended](https://frayinq.github.io/hornresp-extended-web/) · [Fray preview](https://frayinq.github.io/hornresp-extended-web/preview/fray/) · [Aaron preview](https://frayinq.github.io/hornresp-extended-web/preview/aaron/)

Hornresp Extended brings the familiar Hornresp approach to an editable, graph-driven workspace. Build around your driver and enclosure, see how their parameters affect the response, and compare complete designs without leaving the simulator.

## Design and model

- Start with **File → New record** or the included sixth-order series bandpass and tapped-horn examples. The topology catalog covers sealed, vented, passive-radiator, bandpass, transmission-line, horn, Paraflex, and baffle arrangements.
- Edit **Driver**, **Enclosure**, and **Signal & Power** in dedicated parameter tabs. Supported systems can use multiple driver mounts, isobaric pairs, and independent amplifier channels.
- Keep the **System model** visible alongside the response. Choose **Classic** for the acoustic schematic or **Experimental** for dimensional geometry, with **Cabinet layout** and **Free layout** views, port routing and enclosure fit diagnostics.
- Configure drive, repeatable EQ and pass filters, delay, and output limits. Complete semi-inductance (SLE) measurements are recognized when applying a compatible driver.

Experimental geometry is a modeling aid, not a construction plan. Output limits are predicted linear performance, not a guarantee of real-world output; port compression is a highly experimental estimate.

## Response and comparison

Explore **Power response**, **Excursion**, **Impedance**, **Particle velocity**, **Driver power**, **Power & efficiency**, **Acoustic phase**, **Acoustical impedance**, **Group delay**, and **Maximum SPL**.

- **Graph settings** controls visibility, order, the shared frequency range, and synchronized trace cursors. Individual Y axes can be edited directly, and axis limits can be reset.
- Trace readouts use the graph's own units and precision. Idle summaries describe the visible frequency range; the underlying calculated data remains intact.
- Enable **Compare** on the record strip and select the open records to overlay. Each record keeps its own driver, enclosure, signal settings, and room response.
- Adjust **Maximum SPL** using limits for Xmax, Pmax, amplifier voltage, and supported experimental port compression.

## Libraries and workspaces

- **Libraries → Driver library:** browse 95 bundled measurement sets and your local drivers. Group by brand/series, select the exact revision, size, coil and measurement wiring, or browse individual sets. Inspect T/S parameters, ratings, SLE availability, and source information. Import supported local driver files or clipboard data, save new measurements, and explicitly **Use selected** to apply one.
- **Libraries → Record library:** browse saved designs, inspect their driver and room profile, and open or save complete records.
- **Libraries → Room profile library:** build reusable room or cabin transfer functions. Use **Import profile** for an existing transfer file, calculate one from two response files, or import measurements from REW in the **Transfer Function Studio**. Compare and smooth responses, match levels, choose frequency bounds, and save the result. Applying a profile stores a snapshot with the record so later library edits do not silently alter your design. Phase-dependent in-room curves require usable phase data.

Name and switch between independent browser workspaces using **File → Workspaces** or the workspace control. **File → Save** and **Save As** preserve local-library records; **Recover drafts** can recover recent unsaved work where available. Manage autosave, display units, precision presets, theme, keyboard shortcuts and experimental features in **Settings**.

## File exchange and REW

Use **File → Open record file** to open `.hrgui.json` projects. **File → Export → Export current record** downloads the complete project without changing the local library entry.

**File → Import Hornresp record** and the **Stock Hornresp record** and **AkAbak script** export commands support compatible legacy formats. They cannot represent every extended feature, so use project JSON to retain the complete design. Export response data as CSV or response files as ZIP for external analysis.

Right-click a supported response graph and choose **Open in REW**. The local integration requires [REW 5.40 or newer](https://www.roomeqwizard.com/help/help/html/api.html), with its HTTP API enabled in Preferences on port 4735. Allow local network access if your browser asks.

Records, driver presets, room profiles, workspaces and preferences are stored in your browser, separately for each site address. Export the records you want to keep before clearing site data. Main is the published release; Fray and Aaron are development previews whose features may differ.

## Run locally

This is the HTML/JavaScript web edition, not a Windows installer. Download or clone the repository, open a terminal in the folder containing `index.html` and `solver.zip`, and run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py` instead of `python` if needed. Open [http://localhost:8000](http://localhost:8000). The application must be served over HTTP.

The Python solver runs in a browser worker through Pyodide 0.27.7. The web build loads the runtime from jsDelivr; a complete `vendor/` bundle can be used offline. Designs and driver presets are not sent to a simulation server.

## Development

Run `npm test` with Node.js 22 or newer. Solver-archive regression tests are in `scripts/*.test.py`.

- [Formatting contract](FORMAT-SYSTEM.md) and the [component catalog](format-catalog.html) define shared interface presentation. [Graph standard](graph-standard.js) defines graph formatting and behavior.
- Regenerate the bundled driver catalog from Hornresp driver text files with `node scripts/build-driver-catalog.mjs ./path/to/base-drivers ./path/to/additional-drivers`.
- After changing `solver.zip`, run `python scripts/generate-solver-catalog.py` and include the resulting `solver-catalog.js`. The browser checks the archive fingerprint and falls back to the live solver catalog if the snapshot is missing or stale. Use `--check` to verify it before release.

### Commit descriptions

Use a specific subject and short, consistent fields so the review feed can display useful summaries on either contributor branch:

```text
Add group delay to response graphs

What: Plot group delay from unwrapped phase.
Why: Make timing differences easier to compare.
How to test: Open a horn record and enable Group delay.
Testing: Describe the tests actually run.
Significance: Medium
```

Keep each field concise. Include Testing or Evidence only when verified. Use Significance: Low for routine tested changes, or Medium/High for changes requiring review. Do not rewrite published commits solely to change descriptions.

Based on [Robin Christ's Python reconstruction of Hornresp](https://github.com/robinchrist/hornresp). This is an unofficial project, not affiliated with the original Hornresp author. See **Help → Credits** for further references and [the Pyodide license](vendor/LICENSE).
