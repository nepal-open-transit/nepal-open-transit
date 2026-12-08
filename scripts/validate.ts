import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasDevanagari, isInNepalBoundingBox } from "./lib/nepal-bounds.js";
import { scanJsonForPii } from "./lib/pii-scan.js";
import {
  loadCorridors,
  loadFareMatrices,
  loadOperators,
  loadStops,
  listJsonFiles,
  readJsonFile,
  repoRoot,
} from "./lib/loaders.js";

const ROOT = repoRoot();

async function loadSchema(name: string): Promise<object> {
  return readJsonFile<object>(path.join(ROOT, "schemas", name));
}

function fail(messages: string[]): never {
  for (const m of messages) console.error(`ERROR: ${m}`);
  process.exit(1);
}

async function validateSchemas(): Promise<Ajv2020> {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);

  const schemas = [
    "operator.schema.json",
    "stop.schema.json",
    "corridor.schema.json",
    "fare-matrix.schema.json",
  ];
  for (const s of schemas) {
    ajv.addSchema(await loadSchema(s));
  }
  return ajv;
}

async function main(): Promise<void> {
  const errors: string[] = [];
  const ajv = await validateSchemas();

  const validateOperator = ajv.getSchema(
    "https://nepal-open-transit.org/schemas/operator.schema.json"
  )!;
  const validateStop = ajv.getSchema(
    "https://nepal-open-transit.org/schemas/stop.schema.json"
  )!;
  const validateCorridor = ajv.getSchema(
    "https://nepal-open-transit.org/schemas/corridor.schema.json"
  )!;
  const validateFare = ajv.getSchema(
    "https://nepal-open-transit.org/schemas/fare-matrix.schema.json"
  )!;

  const operatorIds = new Set<string>();
  const operatorsDir = path.join(ROOT, "data/operators");
  for (const f of await listJsonFiles(operatorsDir)) {
    const data = await readJsonFile(f);
    const pii = scanJsonForPii(data, f);
    if (pii.length) {
      errors.push(`PII in ${f}: ${pii.map((p) => p.rule).join(", ")}`);
    }
    if (!validateOperator(data)) {
      errors.push(`Schema operator: ${f}: ${ajv.errorsText(validateOperator.errors)}`);
    } else {
      const op = data as { operator_id: string };
      if (operatorIds.has(op.operator_id)) {
        errors.push(`Duplicate operator_id: ${op.operator_id}`);
      }
      operatorIds.add(op.operator_id);
      if (!hasDevanagari((data as { name_ne: string }).name_ne)) {
        errors.push(`Missing Devanagari in name_ne: ${f}`);
      }
    }
  }

  const stopIds = new Set<string>();
  const stopsDir = path.join(ROOT, "data/stops");
  for (const f of await listJsonFiles(stopsDir)) {
    const bundle = await readJsonFile<{ stops: unknown[] }>(f);
    const pii = scanJsonForPii(bundle, f);
    if (pii.length) {
      errors.push(`PII in ${f}: ${pii.map((p) => p.rule).join(", ")}`);
    }
    for (let i = 0; i < bundle.stops.length; i++) {
      const stop = bundle.stops[i];
      if (!validateStop(stop)) {
        errors.push(
          `Schema stop: ${f}[${i}]: ${ajv.errorsText(validateStop.errors)}`
        );
      } else {
        const s = stop as {
          stop_id: string;
          name_ne: string;
          lat: number;
          lon: number;
        };
        if (stopIds.has(s.stop_id)) {
          errors.push(`Duplicate stop_id: ${s.stop_id}`);
        }
        stopIds.add(s.stop_id);
        if (!hasDevanagari(s.name_ne)) {
          errors.push(`Missing Devanagari in name_ne: ${s.stop_id}`);
        }
        if (!isInNepalBoundingBox(s.lat, s.lon)) {
          errors.push(`Stop outside Nepal bbox: ${s.stop_id}`);
        }
      }
    }
  }

  const corridorIds = new Set<string>();
  const corridorsDir = path.join(ROOT, "data/corridors");
  for (const f of await listJsonFiles(corridorsDir)) {
    const data = await readJsonFile(f);
    const pii = scanJsonForPii(data, f);
    if (pii.length) {
      errors.push(`PII in ${f}: ${pii.map((p) => p.rule).join(", ")}`);
    }
    if (!validateCorridor(data)) {
      errors.push(`Schema corridor: ${f}: ${ajv.errorsText(validateCorridor.errors)}`);
    } else {
      const c = data as {
        corridor_id: string;
        name_ne: string;
        stops: { stop_id: string; sequence: number }[];
        operators: string[];
      };
      if (corridorIds.has(c.corridor_id)) {
        errors.push(`Duplicate corridor_id: ${c.corridor_id}`);
      }
      corridorIds.add(c.corridor_id);
      if (!hasDevanagari(c.name_ne)) {
        errors.push(`Missing Devanagari in corridor name_ne: ${c.corridor_id}`);
      }
      const sequences = c.stops.map((s) => s.sequence).sort((a, b) => a - b);
      for (let i = 0; i < sequences.length; i++) {
        if (sequences[i] !== i + 1) {
          errors.push(`Corridor ${c.corridor_id}: stop sequences must be 1..n`);
          break;
        }
      }
      for (const ref of c.stops.map((s) => s.stop_id)) {
        if (!stopIds.has(ref)) {
          errors.push(`Corridor ${c.corridor_id} references unknown stop: ${ref}`);
        }
      }
      for (const oid of c.operators) {
        if (!operatorIds.has(oid)) {
          errors.push(`Corridor ${c.corridor_id} references unknown operator: ${oid}`);
        }
      }
    }
  }

  const faresDir = path.join(ROOT, "data/fares");
  const fareMatrixIds = new Set<string>();
  for (const f of await listJsonFiles(faresDir)) {
    const data = await readJsonFile(f);
    const pii = scanJsonForPii(data, f);
    if (pii.length) {
      errors.push(`PII in ${f}: ${pii.map((p) => p.rule).join(", ")}`);
    }
    if (!validateFare(data)) {
      errors.push(`Schema fare: ${f}: ${ajv.errorsText(validateFare.errors)}`);
    } else {
      const fm = data as {
        fare_matrix_id: string;
        corridor_id: string;
        entries: { from_stop_id: string; to_stop_id: string }[];
        discount_categories: { name_ne: string }[];
      };
      if (fareMatrixIds.has(fm.fare_matrix_id)) {
        errors.push(`Duplicate fare_matrix_id: ${fm.fare_matrix_id}`);
      }
      fareMatrixIds.add(fm.fare_matrix_id);
      if (!corridorIds.has(fm.corridor_id)) {
        errors.push(`Fare matrix references unknown corridor: ${fm.corridor_id}`);
      }
      for (const e of fm.entries) {
        if (!stopIds.has(e.from_stop_id) || !stopIds.has(e.to_stop_id)) {
          errors.push(
            `Fare entry unknown stop: ${e.from_stop_id} -> ${e.to_stop_id}`
          );
        }
      }
      for (const d of fm.discount_categories) {
        if (!hasDevanagari(d.name_ne)) {
          errors.push(`Fare discount missing Devanagari: ${fm.fare_matrix_id}`);
        }
      }
    }
  }

  const unique = [...new Set(errors)];

  if (unique.length) {
    fail(unique);
  }

  const ops = await loadOperators();
  const stops = await loadStops();
  const corridors = await loadCorridors();
  const fares = await loadFareMatrices();

  console.log("Validation OK");
  console.log(
    `  operators: ${ops.size}, stops: ${stops.size}, corridors: ${corridors.size}, fare_matrices: ${fares.size}`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});