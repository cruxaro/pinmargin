# Catalog provenance

The bundled catalog includes factual parameter values from manufacturer sources and no manufacturer artwork, tables reproduced verbatim, firmware, or CAD models. The source references accompany the facts when a reviewer opens or exports a candidate. Pinmargin's two diagrams are generated from the declared pad roles. Footprint strings are fixed project mappings in the documented KiCad naming convention.

| Part | Facts recorded | Sources |
| --- | --- | --- |
| 2N7002AK-Q | Channel and SOT23 pad roles. Voltage ceilings, conditioned continuous current and guaranteed resistance points. | [Nexperia datasheet, tables 2, 3, 5 and 7](https://assets.nexperia.com/documents/data-sheet/2N7002AK-Q.pdf) |
| BSS138AK-Q | Channel and SOT23 pad roles. Voltage ceilings, conditioned continuous current and guaranteed resistance points. | [Nexperia datasheet, tables 2, 3, 5 and 7](https://assets.nexperia.com/documents/data-sheet/BSS138AK-Q.pdf) |
| BSS84AK | P-channel behavior alongside its matching SOT23 pin map. Signed datasheet ratings are represented as magnitudes with the channel stored separately. | [Nexperia datasheet, tables 2, 3, 5 and 7](https://assets.nexperia.com/documents/data-sheet/BSS84AK.pdf) |
| ERJ3EKF1002V | 10 kΩ, 1%, 0603, TCR and ERJ3EK operating limits. | [Exact part](https://industrial.panasonic.com/ww/products/pt/general-purpose-chip-resistors/models/ERJ3EKF1002V) · [Panasonic ERJ3EK table](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C304.pdf#page=3) |
| ERJ3RBD1002V | 10 kΩ, 0.5%, 0603, TCR and ERJ3RB operating limits. | [Exact part](https://industrial.panasonic.com/ww/products/pt/general-purpose-chip-resistors/models/ERJ3RBD1002V) · [Panasonic ERJ3RB table](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C304.pdf#page=2) |
| ERJ3GEYJ103V | 10 kΩ, 5%, 0603, TCR and ERJ3G operating limits. | [Exact part](https://industrial.panasonic.com/ww/products/pt/general-purpose-chip-resistors/models/ERJ3GEYJ103V) · [Panasonic ERJ3G table](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C301.pdf#page=2) |
| ERJ6ENF1002V | 10 kΩ, 1%, 0805, TCR and ERJ6EN operating limits. | [Exact part](https://industrial.panasonic.com/ww/products/pt/general-purpose-chip-resistors/models/ERJ6ENF1002V) · [Panasonic ERJ6EN table](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C304.pdf#page=3) |

The example board and custom parts prefixed DEMO are original test fixtures. Their design limits and output illustrate the checks, with no implication that the board was built or certified. The MIT license covers the source, original examples and screenshots. Manufacturer documents remain under their own terms.
