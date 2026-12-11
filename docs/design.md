# Pinmargin design

A board maintainer reviews substitutions against the operating requirements for a BOM line. A catalog record carries the manufacturer's exact part number, package, limits and test conditions. A BOM row carries the board's own requirements. The current part provides context for comparison, while the board requirements decide the verdict.

## Sources

- Panasonic separates initial tolerance, temperature coefficient, power rating and limiting element voltage. Continuous working voltage is limited by both power and the element voltage. The series tables also give ambient derating and a case-temperature condition. [Precision ERJ datasheet](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C304.pdf) · [General-purpose ERJ datasheet](https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C301.pdf)
- Nexperia lists pin roles independently of package. Its maximum on-state resistance is tied to gate drive, drain current and junction temperature. Continuous drain current depends on gate drive, ambient temperature and the test board. Absolute limiting values are stress ceilings. [2N7002AK-Q](https://assets.nexperia.com/documents/data-sheet/2N7002AK-Q.pdf) · [BSS138AK-Q](https://assets.nexperia.com/documents/data-sheet/BSS138AK-Q.pdf) · [BSS84AK](https://assets.nexperia.com/documents/data-sheet/BSS84AK.pdf)

## Rules

Every check reports pass, fail or unknown. A known conflict gives an incompatible verdict even if other evidence is missing. With no conflict, any unknown gives a needs-evidence verdict. Only a row with all required checks satisfied matches the stated requirements. The workbench evaluates candidate data and never assumes unknown limits from a similar part.

Physical checks compare declared package, footprint and pin roles independently. Resistor tolerance uses exact decimal interval containment. An optional TCR constraint checks the stated coefficient separately from the initial resistance window. Ambient temperature and case temperature govern whether the bundled power evidence applies. The tool computes continuous working voltage only for supported conditions.

MOSFET checks compare channel, the declared operating junction range, listed voltage and continuous-current stress ceilings, and guaranteed maximum on-state resistance at the explicit test point. Pin-compatible N- and P-channel parts can fail the electrical checks. Typical curves, switching losses, dynamic safe operating area and board thermal modeling are outside the rules. A result is a parts review aid. Circuit verification remains with the person responsible for the board.

The browser reads bounded local files, builds an evidence table and exports a JSON record of exactly what was checked. It opens manufacturer links only on deliberate user action. No board data leaves the browser.
