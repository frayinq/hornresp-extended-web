# Workshop formatting framework

The canonical presentation contract is implemented in **format-system.css** and **format-components.js**. Open **format-catalog.html** in the same build to exercise the actual shared numeric-field, warning, library toolbar/list, and confirmation components. The catalog has the real theme palette and is deliberately isolated from saved records.

## Format roles and ownership

| Role | Reusable primitive / class | Visual contract |
|---|---|---|
| Caption, secondary status | `hr-format-secondary` | 12px, muted, 1.35 leading |
| Label | `hr-format-label` | 13px, medium weight |
| Value and general control | `hr-format-control` | 14px, 28px height, 5px corner, one field border |
| Joined numeric value and unit | `joinedValueField()`, `hr-format-unit` | 28px outer height, 26px inner field, 12px unit, single outer border; selectable unit gets divider |
| Comparable value rows | `hr-format-aligned-values` | Fixed common numeric lane within the group; intrinsic unit/arrow suffix, no fixed total field width. Container widths reduce the common lane, never clip suffixes. Independent inline pairs and filter table columns retain their own widths. |
| Group / section / title | `hr-format-group`, `hr-format-section-title`, `hr-format-title` | one hierarchy of 15px section, 17px title, 8px panel corner |
| Action | `hr-format-command` | 28px, 14px, medium. Use `primaryCommand()` for the primary operation. |
| Destructive / disabled / calculated | existing semantic class/attribute | preserve state; don't invent a new stylistic variant |
| List row | `hr-format-list-row` | 32px min, 13px, selected state is visible |
| Badge | `hr-format-badge` or `hr-badge` | 18px min; source/meaning can determine color |
| Anchored menu | `hr-format-menu` | 7px corner, 13px text, shared command rhythm |
| Experimental limitation | `experimentalWarning()` | amber outlined !, accessible About title, concise amber explanation, no disabling merely because experimental |
| Graph/System Model chrome | existing graph header/menu markup | shared hierarchy and command formatting; no change to chart paths, axes, data, dimensions or drawing geometry |

Use existing classes or explicit role classes. Future code should not add new per-panel pixel values for an existing role. Where a semantic reason exists (axis picker, spin button, color swatch, checkbox, graph trace), document the role exception and preserve its behavior. Width is domain/layout-specific; height, font, radius, and state are not. Keep custom themes supported by using current semantic palette variables. Do not add redundant labels to imply hierarchy.

## Application inventory

- App bar, menus, tab strip, active workspace, plus and Compare
- Inspector (Driver, Enclosure, Signal & Power), native and experimental port controls
- System Model chrome, graph headings, context menus, Graph settings/axis dialogs
- Settings (all five tabs), theme editor, keyboard shortcuts, help/credits
- Record, Driver, Room Profile Libraries; browsing/sorting/badges, save/edit/import, bulk action and confirmations
- Transfer Function Studio, graph commands and local/REW source controls
- New Record wizard, recover drafts, workspace switcher, drive/signal dialogs

No released behavior change is implied by this formatting contract. The approved V141 workflow changes are separately tested: Save As selection-driven replacement with return to new; current workspace first; experimental warning parity.

## Acceptance procedure

Check actual rendered controls in all three inspector tabs and every primary dialog on the same viewport. Compare computed field height, font size, radius, borders, unit attachment, and keyboard focus. Inspect dark and light palettes and narrow widths. Confirm graph and Studio dimensions/plots are unchanged by menus. Verify Save As, workspace switching/renaming, badge filtering, and modal return paths under the normal test suite. Any new visual exception must have a meaningful functional explanation.

## V142 composition

The app bar and floating record tabs form one distinct chrome surface. The Inspector's first section has the same top margin, width, legend height, font and border in every tab; the Enclosure configuration is a real section, not a free-floating row. Near-fit can adapt domain-specific content, but must not change the Inspector shell or input styles when users switch tabs. The label and joined-value lanes are shared by Driver, Enclosure, and Signal & Power; specialized multi-input controls extend the same primitive.

Library actions are scoped by object: multi-select belongs with the list and selected-item Delete with detail actions. Topology badges share direct-radiator/horn colors in the chooser, wizard, and Record Library; Room-off is a muted variant of the Room badge. The New Record wizard uses the same section treatment as its related Inspector and library.

## V143 composition and interaction contract

- The same `menu-surface.js` surface/item and `web-context-menu.css` styles serve app-bar dropdown commands, context menus, record add, library entry/import menus, graph and System Model actions. Contents, graph state and actions are independent. Specialized searchable trees share the menu palette/search field and row roles while retaining real tree semantics, not a generic command menu. Remove legacy per-surface menu styling rather than layering it.
- Relative sliders use a shared theme rail, neutral detent and movement span with a native 1rem thumb. A calculated value's former slider remains disabled and visible (no layout shift); retain edge hold/physical bounds and precision input behavior. Advanced-only enclosure fields show a marked edge; normally visible active specialist controls aren't marked just for being specialist. Clear/Undo actions remain recognizable secondary commands.
- Actual Graph Settings composition separates visibility/order, axes and behavioral preferences. Units, Autosave and Settings are a deliberate quick-preference cluster. Library and Studio layouts use stable frames and actions outside the scrolling body. Enclosure Summary separates live sample preview from export actions and groups the exported content in readable cards, never recomputes response data from appearance.
- Experimental layout guidance stays with its existing warning and menu controls. The reference catalog uses generic samples and the real shared menu implementation; no personal overlay material.


## V144 field sizing

- Single-choice selects use one palette-driven inset chevron with a reserved text-free end lane (1.5rem, 1.25rem for compact units). Native listboxes and forced-colors mode retain their own presentation.
- Joined ordinary numeric fields reserve approximately six numeric characters and the unit's intrinsic label width. Default inspector lane is the sum of numeric and unit widths (5.4rem + 4.4rem); narrow control containers reduce the *label* lane first, then stack labels and choices rather than trimming the selected value.
- Compact multi-column filter rows reserve room for the longest supported type, pass profile and slope labels, plus numeric values with units. A narrow inspector scrolls the filter table rather than shrinking fields into unreadable values.
- Flare choice text uses the full descriptive profile name without duplicating the native short identifier; the native IDs and stored values remain unchanged.


## V144 typography and action roles

| Role | Size | Weight | Ink / state |
|---|---:|---:|---|
| Title | 17px | 650 | Primary |
| Section | 15px | 650 | Primary |
| Label / menu row | 13px | 550 | Primary |
| Body / field value | 14px | 400 | Primary |
| Action | 14px | 550 | Primary |
| Supporting / unit | 12px | 400 | Secondary |
| Calculated value | 14px | 400 italic | Calculated accent |
| Disabled action/control | Same role | Same role | 56% opacity |
| Destructive action | 14px | 550 | Danger ink + visible button surface |
| Undo | 14px | 550 | Neutral button |
| Experimental warning | Existing warning component | — | Amber outlined ! |

Native system font. Exceptions: SVG graph/diagram coordinates, code and keyboard monospace, glyph sizes, semantic trace/badge/warning colors.

| Reorder | Shared grip, keyboard and drag states | `reorderHandle()` + `format-system.css` |

Catalog change records: `format-history.js`.

| Modal | Uniform backdrop + shared soft elevation | `--hr-format-modal-backdrop`, `--hr-format-modal-shadow` |

| Inspector category | Shared border, 8/12/12px padding, 28px fields, 4px row gap | `format-system.css`; specialized geometry tables retain layout |

| Acceptance | `format-catalog.html` live states; `?format-audit=1` → Check format | Compare inspector styles under dark/light, sample a populated record. |

| Panel options | Top inline-end; item-specific actions stay with their item | `hr-format-panel-options` |

| Library selection | Identity, glanceable labeled metrics, secondary details, contextual actions | `formatLibraryOverview()` + shared library styles |
