# Hornresp Extended Web

**Open in browser:** [Main](https://frayinq.github.io/hornresp-extended-web/) · [Fray preview](https://frayinq.github.io/hornresp-extended-web/preview/fray/) · [Aaron preview](https://frayinq.github.io/hornresp-extended-web/preview/aaron/)

A browser-based loudspeaker enclosure simulator with extended horn geometry. Add horn sections beyond the stock Hornresp limit, choose custom tap points on supported designs, and compare acoustic and electrical responses across records.

This repository contains the **HTML/JavaScript web edition**, not a Windows installer or the original Hornresp executable. The bundled Python solver runs in a browser worker through Pyodide.

## Run locally

Download the repository with **Code → Download ZIP**, or clone it. Open a terminal in the extracted folder containing `index.html` and `solver.zip`, then run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

On Windows, try `py` instead of `python` if needed. Open [http://localhost:8000](http://localhost:8000) in your browser. Don’t double-click `index.html`: the browser worker needs the app served over HTTP.

This checkout loads Pyodide **0.27.7** from jsDelivr, so it needs internet access to load the runtime. A complete `vendor/` runtime bundle can be used instead for offline use. Enclosure calculations run on your device; the app does not send your designs or driver presets to a simulation server.

## What you can do

- Start with the **Default Tapped Horn** or use **File → New** to pick a topology. Choose physical horn geometry and connections rather than redundant numbered presets. Switch between the cabinet preview, dimensioned size model and acoustic connection diagram.
- View SPL, excursion, impedance magnitude, particle velocity, input/output power, and acoustic phase. Use **Tools → Compare** to overlay results from open records.
- Set up supported multi-driver and isobaric arrangements. Use **Signal → EQ and delay** to model system or individual-driver drive settings.
- Use **File → Save As** to keep the full design as a `.hrgui.json` project. **File → Import / Export** supports stock Hornresp text records when the layout and settings can be represented in that format. Use project JSON for extended geometry and signal settings.

## Driver presets

With a record open, choose **File → Paste Driver from Database** to browse the **95 bundled presets**. You can also import a Hornresp driver `.txt` or save the current driver to the database. A local preset with the same name takes precedence; removing the local copy reveals the bundled entry again.

The catalog includes 89 supplied presets and six selected model-only presets. Check the preset against your specific driver and wiring before using it. This web build preserves extra Hornresp fields such as semi-inductance and damping when exchanging driver files, but does not apply them in the solver.

Local records, user presets, and preferences belong to the current browser and site address. They do not sync across devices. Export anything you want to keep before clearing site data.

## Open a response in Room EQ Wizard

Right-click an SPL, acoustic phase or impedance graph and choose **Open in REW**. Use [REW 5.40 or newer](https://www.roomeqwizard.com/help/help/html/api.html) with its API running in Preferences on local port 4735. Grant local network access if the browser asks. Supported visible curves are sent to your running copy of REW; phase is paired with simulated SPL. REW does not accept excursion, air velocity or watts as measurement responses.

## Development

Run `npm test` with Node.js 22 or newer. To rebuild the bundled catalog from folders of Hornresp driver text files:

```sh
node scripts/build-driver-catalog.mjs ./path/to/base-drivers ./path/to/additional-drivers
```

The simulator is based on [Robin Christ’s Python reconstruction of Hornresp](https://github.com/robinchrist/hornresp). This is an unofficial project and is not affiliated with the original Hornresp author. The Pyodide license is in [`vendor/LICENSE`](vendor/LICENSE).
