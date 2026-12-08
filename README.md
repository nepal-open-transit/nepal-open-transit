# Nepal Open Transit

Community-maintained **open public transit data** for Nepal, published under the
[Open Database License (ODbL) v1.0](data/DATA-LICENSE.md). The repository
includes validation tooling, a versioned JSON **bundle** for downstream apps, and
**GTFS** exports built from the same source data.

The first corridor is **Butwal (Golpark) → Belhiya (Sunauli border)** along the
Siddhartha Highway in **Rupandehi district, Lumbini Province**.

> **Privacy:** Only public metadata belongs in this repo. No personal phone
> numbers, owner PII, citizenship/PAN, or bank details. See
> [CONTRIBUTING.md](CONTRIBUTING.md).

## Repository layout

```
schemas/           JSON Schema (operator, stop, corridor, fare-matrix)
data/
  operators/       Public operator metadata (stable operator_id)
  stops/           Stops grouped by district/municipality area
  corridors/       Ordered routes (sequences, distances, durations)
  fares/           Fare matrices (NPR), discounts, sources
scripts/
  validate.ts      Schema + integrity + Nepal bounds + PII scan
  build-gtfs.ts    GTFS text files, zip, and bundle JSON
dist/              Build output (gitignored): gtfs/, gtfs.zip, bundle
```

**Code** (scripts, schemas, workflows) is [MIT licensed](LICENSE).

## Quick start

```bash
npm ci
npm run validate
npm test
npm run build-gtfs
```

Outputs:

- `dist/gtfs/` — `agency.txt`, `stops.txt`, `routes.txt`, `trips.txt`,
  `stop_times.txt`, `calendar.txt`, `fare_attributes.txt`, `fare_rules.txt`
- `dist/gtfs.zip` — archive of the above
- `dist/nepal-open-transit.bundle.json` — versioned aggregate (see below)

## Bundle contract (for downstream consumers)

Released builds attach **`nepal-open-transit.bundle.json`** to
[GitHub Releases](https://github.com/nepal-open-transit/nepal-open-transit/releases)
tagged `v<package.json semver>` (e.g. `v0.1.0`). Consumers may also fetch a
**pinned** raw URL, for example via jsDelivr:

`https://cdn.jsdelivr.net/gh/nepal-open-transit/nepal-open-transit@v0.1.0/dist/nepal-open-transit.bundle.json`

(Replace the tag when you upgrade.)

### Shape (stable keys)

| Field | Description |
|-------|-------------|
| `bundle_schema_version` | Semver for the bundle JSON shape (breaking changes → major bump) |
| `package_semver` | Version from `package.json` / git release tag |
| `generated_at` | ISO-8601 UTC timestamp when built |
| `operators` | Map of `operator_id` → operator record |
| `stops` | Map of `stop_id` → stop record |
| `corridors` | Map of `corridor_id` → corridor record |
| `fares` | Map of `fare_matrix_id` → fare matrix record |

Downstream systems (for example a mobility app’s **private backend**) typically:

1. Pin a **semver** release and download the bundle from GitHub Releases or a
   CDN URL fixed to that tag.
2. Load public stops, corridors, and fares from the bundle.
3. **Join** their own private operator records (fleet, ticketing, live AVL) on
   **`operator_id`** — IDs in this repo are stable public identifiers only.

Breaking changes to the bundle shape require a **major** bump of
`bundle_schema_version` and coordinated consumer updates.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Non-technical contributors can use the
[New route or stop issue form](https://github.com/nepal-open-transit/nepal-open-transit/issues/new/choose).

## CI and releases

On every pull request, GitHub Actions runs `npm ci`, `validate`, `test`, and
`build-gtfs`.

On push to `main`, CI also builds release assets (`gtfs.zip` and the bundle) and
publishes them to GitHub Releases using the version in `package.json`.