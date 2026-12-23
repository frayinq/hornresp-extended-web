# Hornresp Extended Web

**Open in browser:** [Main](https://frayinq.github.io/hornresp-extended-web/) · [Fray preview](https://frayinq.github.io/hornresp-extended-web/preview/fray/) · [Aaron preview](https://frayinq.github.io/hornresp-extended-web/preview/aaron/)

An unofficial browser-based loudspeaker enclosure simulator. The numerical solver runs locally in a Web Worker using Pyodide. It does not upload your designs or saved driver records. The GitHub build loads the pinned Pyodide 0.27.7 runtime from its recommended CDN. The downloadable web build can use the included runtime offline.

## Run locally

From this directory, run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py` instead of `python` if needed. Then open [localhost:8000](http://localhost:8000). Opening `index.html` directly from disk will not start the worker.

## Driver database

Use **File → Paste driver from database**. The 95 built-in presets are available on a fresh browser profile. You can also import a Hornresp driver text file or save your current driver. A local preset with the same name overrides a built-in preset on that browser; removing it reveals the built-in version again.

The catalog includes 89 presets from the supplied driver archive and six selected model-only presets from a separate Hornresp library. These are reference values, not guaranteed specifications. Verify the impedance, wiring, and measurements against your particular driver. Extra Hornresp settings such as semi-inductance and damping are preserved for export, but this web solver does not apply them.

Pyodide’s third-party license is in `vendor/LICENSE`. This project is not affiliated with or endorsed by the original Hornresp author. The original Windows executable and installer are not included.

## Open a response in Room EQ Wizard

On Fray, right-click an SPL, acoustic phase, or impedance graph and choose **Open in REW**. Use [REW 5.40 or newer](https://www.roomeqwizard.com/help/help/html/api.html) with its API running in Preferences, on its default local port 4735. If your browser asks, grant the page local network access. The visible supported curves are imported into your running copy of REW; they do not go to GitHub. Phase is sent along with its simulated SPL curve. REW does not accept excursion, air velocity or watts as measurement responses.

## Test

Use Node.js 22+ and run `npm test`. To rebuild the built-in catalog from Hornresp driver text files:

```sh
node scripts/build-driver-catalog.mjs ./path/to/base-drivers ./path/to/additional-drivers
```
