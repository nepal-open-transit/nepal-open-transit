import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import archiver from "archiver";
import {
  BUNDLE_SCHEMA_VERSION,
  loadCorridors,
  loadFareMatrices,
  loadOperators,
  loadStops,
  repoRoot,
} from "./lib/loaders.js";

const ROOT = repoRoot();

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers: string[], rows: Array<Record<string, string | number>>): string {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h] ?? "")).join(","));
  }
  return lines.join("\n") + "\n";
}

async function readPackageVersion(): Promise<string> {
  const pkg = JSON.parse(
    await readFile(path.join(ROOT, "package.json"), "utf8")
  ) as { version: string };
  return pkg.version;
}

async function main(): Promise<void> {
  const operators = await loadOperators();
  const stops = await loadStops();
  const corridors = await loadCorridors();
  const fares = await loadFareMatrices();

  const distGtfs = path.join(ROOT, "dist/gtfs");
  await mkdir(distGtfs, { recursive: true });

  const agencyRows = [...operators.values()].map((op) => ({
    agency_id: op.operator_id,
    agency_name: op.name_en,
    agency_url: op.website_url ?? "https://github.com/nepal-open-transit/nepal-open-transit",
    agency_timezone: "Asia/Kathmandu",
    agency_lang: "en",
  }));

  await writeFile(
    path.join(distGtfs, "agency.txt"),
    toCsv(
      ["agency_id", "agency_name", "agency_url", "agency_timezone", "agency_lang"],
      agencyRows
    )
  );

  const stopRows = [...stops.values()].map((s) => ({
    stop_id: s.stop_id,
    stop_name: s.name_en,
    stop_lat: s.lat,
    stop_lon: s.lon,
    zone_id: s.municipality.replace(/\s+/g, "_").toLowerCase(),
  }));

  await writeFile(
    path.join(distGtfs, "stops.txt"),
    toCsv(["stop_id", "stop_name", "stop_lat", "stop_lon", "zone_id"], stopRows)
  );

  const routeRows: Array<Record<string, string | number>> = [];
  const tripRows: Array<Record<string, string | number>> = [];
  const stopTimeRows: Array<Record<string, string | number>> = [];
  let tripCounter = 1;

  for (const corridor of corridors.values()) {
    const routeId = corridor.corridor_id;
    routeRows.push({
      route_id: routeId,
      agency_id: corridor.operators[0] ?? "unknown",
      route_short_name: "BG-BEL",
      route_long_name: corridor.name_en,
      route_type: 3,
    });

    for (const agencyId of corridor.operators) {
      const tripId = `trip-${routeId}-${agencyId}-${tripCounter++}`;
      tripRows.push({
        route_id: routeId,
        service_id: "daily",
        trip_id: tripId,
        trip_headsign: "Belhiya (Sunauli border)",
      });

      const sorted = [...corridor.stops].sort((a, b) => a.sequence - b.sequence);
      const [startH, startM] = corridor.operating_hours.start.split(":").map(Number);
      let minutes = startH * 60 + startM;

      for (const cs of sorted) {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        const arrival = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
        stopTimeRows.push({
          trip_id: tripId,
          arrival_time: arrival,
          departure_time: arrival,
          stop_id: cs.stop_id,
          stop_sequence: cs.sequence,
        });
        minutes += cs.duration_to_next_min ?? cs.duration_from_previous_min ?? 5;
      }
    }
  }

  await writeFile(
    path.join(distGtfs, "routes.txt"),
    toCsv(
      [
        "route_id",
        "agency_id",
        "route_short_name",
        "route_long_name",
        "route_type",
      ],
      routeRows
    )
  );

  await writeFile(
    path.join(distGtfs, "trips.txt"),
    toCsv(
      ["route_id", "service_id", "trip_id", "trip_headsign"],
      tripRows
    )
  );

  await writeFile(
    path.join(distGtfs, "stop_times.txt"),
    toCsv(
      ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"],
      stopTimeRows
    )
  );

  await writeFile(
    path.join(distGtfs, "calendar.txt"),
    toCsv(
      [
        "service_id",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
        "start_date",
        "end_date",
      ],
      [
        {
          service_id: "daily",
          monday: 1,
          tuesday: 1,
          wednesday: 1,
          thursday: 1,
          friday: 1,
          saturday: 1,
          sunday: 1,
          start_date: "20250101",
          end_date: "20261231",
        },
      ]
    )
  );

  const fareAttrRows: Array<Record<string, string | number>> = [];
  const fareRuleRows: Array<Record<string, string | number>> = [];
  let fareId = 1;

  for (const fm of fares.values()) {
    const corridor = corridors.get(fm.corridor_id);
    if (!corridor) continue;
    const routeId = corridor.corridor_id;
    for (const entry of fm.entries) {
      const id = `fare_${fareId++}`;
      fareAttrRows.push({
        fare_id: id,
        price: entry.fare_npr,
        currency_type: fm.currency,
      });
      fareRuleRows.push({
        fare_id: id,
        route_id: routeId,
        origin_id: entry.from_stop_id,
        destination_id: entry.to_stop_id,
      });
    }
  }

  await writeFile(
    path.join(distGtfs, "fare_attributes.txt"),
    toCsv(["fare_id", "price", "currency_type"], fareAttrRows)
  );

  await writeFile(
    path.join(distGtfs, "fare_rules.txt"),
    toCsv(["fare_id", "route_id", "origin_id", "destination_id"], fareRuleRows)
  );

  const zipPath = path.join(ROOT, "dist/gtfs.zip");
  await new Promise<void>((resolve, reject) => {
    const output = createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 9 } });
    output.on("close", () => resolve());
    archive.on("error", reject);
    archive.pipe(output);
    archive.directory(distGtfs, false);
    archive.finalize();
  });

  const semver = await readPackageVersion();
  const operatorsById: Record<string, unknown> = {};
  for (const [id, op] of operators) operatorsById[id] = op;

  const stopsById: Record<string, unknown> = {};
  for (const [id, s] of stops) stopsById[id] = s;

  const corridorsById: Record<string, unknown> = {};
  for (const [id, c] of corridors) corridorsById[id] = c;

  const faresById: Record<string, unknown> = {};
  for (const [id, f] of fares) faresById[id] = f;

  const bundle = {
    bundle_schema_version: BUNDLE_SCHEMA_VERSION,
    package_semver: semver,
    generated_at: new Date().toISOString(),
    operators: operatorsById,
    stops: stopsById,
    corridors: corridorsById,
    fares: faresById,
  };

  await mkdir(path.join(ROOT, "dist"), { recursive: true });
  await writeFile(
    path.join(ROOT, "dist/nepal-open-transit.bundle.json"),
    JSON.stringify(bundle, null, 2) + "\n"
  );

  console.log("GTFS build OK");
  console.log(`  dist/gtfs/ (${agencyRows.length} agencies, ${stopRows.length} stops)`);
  console.log(`  dist/gtfs.zip`);
  console.log(`  dist/nepal-open-transit.bundle.json (schema ${BUNDLE_SCHEMA_VERSION})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});