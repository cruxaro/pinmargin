# File formats

Files use UTF-8. Each import is capped at 1 MB. Numbers are decimal magnitudes or temperatures with up to six fractional digits. Units are part of the field name. An empty field means unknown.

## BOM CSV

Use a header and one row per line or group of BOM references. A reference is required. Optional fields are `quantity`, `original_mpn`, `value` and `note`. Typical headings such as Reference, References, Ref, Designator, Quantity, Qty, MPN and Manufacturer Part Number are recognized. Extra columns are ignored. Grouped designators can use spaces or a quoted comma-separated cell. Repeated designators are rejected.

| Field | Meaning |
| --- | --- |
| `kind` | `resistor` or `mosfet` |
| `package` | Verified package designation |
| `footprint` | Board-library land-pattern ID |
| `pins` | Pad-to-role list such as `1:gate;2:source;3:drain` or `1:passive;2:passive` |

Use `?` for an unknown role. Physical comparison uses declared package, footprint and pad role. Footprint IDs have case-insensitive exact matching. Package aliases are limited to SOT-23, SOT23-3, SOT-23-3 and TO-236AB for SOT23, and explicit EIA or metric forms for 0603 or 0805. The workbench does not validate pad dimensions or soldering.

Resistor rows support:

- `resistance_ohm` and `tolerance_pct` for the initial acceptable resistance interval.
- `tcr_ppm_c` for an optional absolute temperature-coefficient limit.
- `ambient_min_c`, `ambient_max_c` and `case_max_c` for the board temperatures.
- `voltage_v` and `power_mw` for the board's maximum continuous stresses. Use independently established values.

MOSFET rows support:

- `channel` as `n` or `p`. Voltage and current fields use magnitudes in either channel.
- `drain_voltage_v` and `gate_peak_v` for peak stress, and `gate_drive_v` for the on-state drive.
- `load_ma` and `rds_max_ohm` for continuous current and maximum on-resistance.
- `junction_min_c` and `junction_max_c` for the declared minimum and maximum operating junction temperatures. Both are needed to pass the range check. Specify `junction_c` separately as the on-resistance test point within that range. If the point does not cover the maximum, the on-resistance result is unknown.
- `ambient_c` and `mounting` for the continuous-current test conditions. The curated profile `nexperia-fr4-drain-1cm2` denotes the single-sided tin-plated FR4 test board with a 1 cm² drain mounting pad from the cited datasheets.

The original MPN is context. It does not supply missing conditions or constraints on its own. The browser editor can fill them after import.

## Catalog JSON

A catalog object has `version: 1` and a `parts` list. Each part needs a unique `id`, `mpn` and `kind`. It can also give `manufacturer`, `package`, `footprints` (an array), `pins` (an object keyed by pad number), `specs` and `source`. An absent catalog field remains unknown. The imported catalog supplements the curated list and cannot replace a curated ID.

`source` takes an HTTPS `datasheet` URL, an optional HTTPS `product` URL, and a `note` naming relevant tables or test conditions. The app records the reference from the file. It does not verify user-supplied claims or fetch the URL.

- **Resistor specs.** `resistance_ohm`, `tolerance_pct`, `tcr_ppm_c`, `ambient_min_c`, `ambient_max_c`, `case_limit_c`, `element_max_v`, `full_power_mw` and `full_power_ambient_c`. Above the recorded full-power ambient point, the workbench reports the derating requirement and leaves the applicable rating unknown. The resistor voltage calculation uses the datasheet's nominal-resistance formula, limited by the element voltage.
- **MOSFET specs.** `channel`, `junction_min_c` and `junction_max_c`, optional `drain` and `gate` objects with `max_v` and `at_junction_c`. The `current` array uses `gate_v`, `ambient_c`, `mounting` and `max_ma`. The `on_resistance` array uses `gate_v`, `load_ma`, `junction_c` and `max_ohm`. Enter guaranteed maxima at the documented conditions. The tool will not turn threshold voltage, a typical graph or a pulse current rating into continuous operating evidence.

Both files are bounded by record and field sizes. A BOM supports 600 rows and a custom catalog supports 320 parts. Up to 24 distinct operating points can be supplied in each conditioned array. Export version 1 contains the selected board line, candidate record, verdict and individual checks.
