# Security and privacy

The server binds to 127.0.0.1, validates the Host header, and serves fixed assets over GET and HEAD. There is no upload route. A restrictive content security policy limits script, style and connection sources to the local origin. The app loads its bundled catalog and example from the same local server.

BOM and catalog files are read in the browser, capped at 1 MB, and checked for valid UTF-8, bounded rows, supported fields and finite numeric ranges. Custom catalog data cannot replace curated IDs. Imported labels are inserted as text. A datasheet link uses HTTPS, may contain no credentials, and opens only when clicked. The app stores no imported data beyond the current page session.

A JSON report includes the selected board requirements, original and candidate part numbers, and catalog evidence. Share proprietary design data only with intended recipients. Report security issues privately using a synthetic BOM.
