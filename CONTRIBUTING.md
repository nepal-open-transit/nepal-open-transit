# Contributing to Nepal Open Transit

Thank you for helping build a community-maintained open public transit dataset
for Nepal. This project starts with the **Butwal (Golpark) – Belhiya (Sunauli
border)** corridor in Rupandehi district, Lumbini Province, and will grow route
by route.

## Privacy (non-negotiable)

**Public metadata only.** Never open an issue or pull request that includes:

- Personal mobile or landline numbers (including `98xxxxxxxx`, `97xxxxxxxx`, or `+977` mobiles tied to individuals)
- Bus owner names, home addresses, or private contact details
- Citizenship numbers, PAN numbers, bank account numbers, or KYC documents
- Private contracts, payment receipts, or internal operator spreadsheets

Acceptable examples: committee or company **public** names, **office area**
descriptions, **official** fare notices (with source), and stop locations with
landmarks.

The `npm run validate` script runs an automated PII scan and **fails the build**
if suspicious patterns appear.

## Data layout

| Path | Purpose |
|------|---------|
| `schemas/` | JSON Schema for operators, stops, corridors, fare matrices |
| `data/operators/` | One JSON file per operator (`operator_id`, names EN/NE, type) |
| `data/stops/` | Stop lists grouped by district/municipality area |
| `data/corridors/` | Ordered stop sequences, distances, durations, hours |
| `data/fares/` | NPR fare matrices, discount categories, `effective_date`, `source` |

Fares not taken from an official public notice must set `"sample": true` and
explain the source in the `source` field.

Coordinates should be realistic for Nepal; include `coordinate_source` and
`coordinate_accuracy`. Stops must fall inside the Nepal bounding box used by
validation (lat 26.3–30.5, lon 80.0–88.2).

## Development

Requirements: Node.js 20+.

```bash
npm ci
npm run validate   # schema + referential integrity + PII scan
npm test
npm run build-gtfs # writes dist/ (gitignored)
```

Pull requests should keep `validate`, tests, and `build-gtfs` passing. CI runs
the same steps on every PR.

## Proposing changes without Git

Use the **[New route or stop](https://github.com/nepal-open-transit/nepal-open-transit/issues/new/choose)**
issue form. Maintainers can translate your report into JSON.

## Licensing your contributions

- **Data** you add in `data/` is licensed under [ODbL 1.0](data/DATA-LICENSE.md).
- **Code** (scripts, schemas, CI) is licensed under the MIT License ([LICENSE](LICENSE)).

By contributing, you agree that your contributions may be published under these
licenses.