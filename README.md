# Hornresp Extended Web

Hornresp Extended brings the fundamentals of Hornresp into a configurable browser workspace. Develop loudspeaker designs with interactive controls, inspect and compare their simulated responses, and reuse saved drivers, records, and measurements.

## Contents

- [Start a record](#start-a-record)
- [Configure a system](#configure-a-system)
- [View and compare results](#view-and-compare-results)
- [Save, import, and export](#save-import-and-export)
- [Add a room profile](#add-a-room-profile)
- [Manage workspaces and preferences](#manage-workspaces-and-preferences)
- [Advanced](#advanced)
- [Run locally](#run-locally)
- [About this project](#about-this-project)

## Start a record

A record is a loudspeaker design with its own driver, enclosure, and signal settings. Each open record has a tab at the top of the application. Click the + button beside the tabs to create a record and choose its starting configuration. Switch tabs to work on different designs.

Use the three tabs on the left to edit the active record:

- **Driver:** enter or load the driver parameters.
- **Enclosure:** choose the arrangement and edit its dimensions and other settings.
- **Signal & Power:** set the input voltage, amplifier, filters, and delay.

On the right, use **System model** to see the acoustic arrangement and the response graphs to inspect the results. Both update as you change the record. The model is a schematic, not a fabrication drawing.

## Configure a system

### Choose or enter a driver

Open Driver to enter the measured Thiele/Small (T/S) parameters directly. Calculated fields are distinguished from entered values; replace a calculated value with a measured one where available.

If you want to reuse a driver or start with a bundled example, open **Libraries → Driver Library**. Find a brand and model, inspect the available parameter sets, ratings, and source information, then choose **Use selected** to apply it to the active record. Verify bundled values against your actual driver.

Use the library to import compatible driver files or clipboard measurements, or save the current driver's parameters for another project.

### Configure the enclosure

Open Enclosure and select the enclosure type. The available fields change with the selected design, including sealed, bass reflex, passive radiator, bandpass, transmission line, horn, Paraflex, and baffle arrangements. Enter the dimensions and other parameters, then check the updated **System model** and graphs.

Set **Radiation space** in Enclosure to match the intended installation.

### Set the signal and power

Open **Signal & Power** to set the input voltage, source resistance, and amplifier settings. If you want to see the effect of a crossover, equalization (EQ), or delay, configure those settings here without changing the driver or enclosure.

## View and compare results

### Choose which graphs to show

Open **Graph settings** to choose visible response graphs and set the shared frequency range. Rearrange graphs by dragging them, and edit each graph's vertical axis independently or reset its limits to the automatic range.

Move the cursor over a graph to inspect values at the same frequency across the displayed graphs. Use the trace checkboxes to show or hide curves. These viewing controls do not change the simulation.

For a quick check of a design, show the graphs relevant to what you want to inspect:

- **Output at the selected voltage:** **Power response**.
- **Driver movement or electrical loading:** Excursion and Impedance.
- **Air velocity through ports or horn stations:** Particle velocity.
- **Power and efficiency:** Driver power and Power & efficiency.
- **Phase, acoustic loading, or timing:** Acoustic phase, Acoustical impedance, and Group delay.

### Maximum SPL

Use **Power response** when you want to see predicted output at the input voltage set in **Signal & Power**. Use **Maximum SPL** to see estimated maximum output at each frequency under the enabled limits.

Enter the driver's excursion and power ratings and, if applicable, the amplifier's maximum voltage. In **Maximum SPL**, show the individual limit curves to see whether excursion, power, or amplifier voltage is restricting output. The combined curve follows the lowest enabled limit at each frequency. Enable or disable limits as needed.

For example, if you are comparing bass reflex designs and want to find which can play louder before reaching a limit, enable **Maximum SPL** with the relevant limits in each record. Its combined curve is a theoretical maximum at each frequency rather than a response at one fixed voltage.

### Compare designs

If you want to compare two enclosure alignments without replacing your existing design, open a separate record for each.

1. Create or open the records and configure each one independently.
1. Enable **Compare** on the record strip.
1. Select the records to compare. Their curves appear together on the corresponding graphs.

Each record retains its own driver, enclosure, and signal settings. Switch **Compare** off to return to the individual record.

## Save, import, and export

### Save and reopen designs

The **Record Library** stores complete designs. Use **File → Save** or **Save As** to save the active record. Open the Record Library when you want to reopen a saved design.

Each open record can have changes that have not been saved to its library entry. Save when you want to update the stored design.

### Share or back up a design

- To export the record as it exists in the active tab, including unsaved edits, use **File → Export → Export current record**. This does not replace its saved library entry.
- To export only the saved version, download the corresponding entry from the **Record Library**.
- To open a native .hrgui.json project file, use **File → Open record file**.

Compatible Stock Hornresp records can also be imported or exported, and AkAbak scripts can be exported. Use the native project format when you need to retain settings that other formats cannot represent. Export response data as CSV or as response files in a ZIP archive when you want to analyze it elsewhere.

## Add a room profile

Use a room profile to include the measured response changes of a room, vehicle, or other listening environment in your simulation. The Room Profile Library stores reusable profiles and starts empty until you add one.

1. Open **Libraries → Room Profile Library → Import profile**.
1. If you already have a transfer function file (the measured response change), import it directly. If you have separate measured and reference responses, choose the option to calculate it from both measurements.
1. Review the result and save the profile with an identifiable name.
1. Open the in-room response settings in **Signal & Power** and apply the saved profile to the record.

If you want to compare enclosure designs for the same vehicle, apply the same saved room profile to each record and use **Compare**. Each record retains a snapshot of its selected profile, including when it is saved to the **Record Library**. Editing the library entry does not silently change existing designs.

## Manage workspaces and preferences

Workspaces keep separate sets of open record tabs and **Compare** arrangements. If you want to switch between projects without mixing their tabs, use **File → Workspaces** or the workspace control in the toolbar.

Open **Settings** to customize display units, precision, autosave, theme, and keyboard shortcuts. To recover unsaved work, use **File → Recover drafts** where available.

Records, driver sets, room profiles, workspaces, and preferences are stored in the browser, separately for each site address. Export important designs before clearing site data or switching browsers.

## Advanced

### Advanced driver and enclosure controls

Enable Advanced controls when you need additional driver or enclosure parameters. If you have a complete semi-inductance measurement set for the driver, use the semi-inductance option in Driver. Use Driver arrangement for multiple mounts or isobaric pairs where supported.

### Refine a room profile

Open a room profile from the Room Profile Library to use the **Transfer Function Studio**. If you need to adjust a profile rather than import a new one, use the saved measured and reference responses when available.

- Use level matching to adjust the relationship between the measured and reference levels.
- Use smoothing to refine the response and set the usable frequency range.
- Review the resulting transfer function, then save the profile.

Magnitude-only files do not supply phase-dependent results. Use appropriate measurements for the information you intend to evaluate.

### Work directly with REW

To exchange data with Room EQ Wizard (REW), use version 5.40 or newer and enable its HTTP API in Preferences on port 4735. Grant local network access if requested by your browser.

- To inspect a simulated curve in REW, right-click a supported response graph and select **Open in REW**.
- To create a room profile from a transfer function or a pair of measurements already open in REW, use the REW import option in the Room Profile Library.

## Run locally

Download or clone the repository and serve the folder containing index.html and solver.zip over HTTP. No Windows installer is required. For example, run the following command in a terminal:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

On Windows, use py instead of python if necessary. Then open [http://localhost:8000](http://localhost:8000).

The solver runs locally in a browser worker using Pyodide. Designs and measurements are not sent to a simulation server. The runtime is loaded from the network by default; a complete vendor bundle supports offline operation.

## About this project

This is an unofficial project based on [Robin Christ's Python reconstruction of Hornresp](https://github.com/robinchrist/hornresp), and is not affiliated with the original Hornresp author. See **Help → Credits** for additional references and the [Pyodide license](vendor/LICENSE).

For development and testing, see [CONTRIBUTING.md](CONTRIBUTING.md).
