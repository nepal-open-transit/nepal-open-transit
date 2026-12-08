import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function repoRoot(): string {
  return ROOT;
}

export async function readJsonFile<T>(absPath: string): Promise<T> {
  const raw = await readFile(absPath, "utf8");
  return JSON.parse(raw) as T;
}

export async function listJsonFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => path.join(dir, e.name))
    .sort();
}

export type Operator = {
  operator_id: string;
  name_en: string;
  name_ne: string;
  type: string;
  website_url?: string;
  office_area_en?: string;
  office_area_ne?: string;
  notes_en?: string;
  source?: string;
};

export type Stop = {
  stop_id: string;
  name_en: string;
  name_ne: string;
  lat: number;
  lon: number;
  landmark_en?: string;
  landmark_ne?: string;
  municipality: string;
  ward: number;
  district?: string;
  province?: string;
  coordinate_source: string;
  coordinate_accuracy: string;
  notes_en?: string;
};

export type StopFile = {
  district?: string;
  province?: string;
  stops: Stop[];
};

export type Corridor = {
  corridor_id: string;
  name_en: string;
  name_ne: string;
  district: string;
  province: string;
  stops: Array<{
    stop_id: string;
    sequence: number;
    cumulative_distance_km: number;
    duration_from_previous_min?: number;
    duration_to_next_min?: number;
  }>;
  operators: string[];
  operating_hours: {
    start: string;
    end: string;
    days: string[];
  };
  headway_min_peak?: number;
  headway_min_off_peak?: number;
};

export type FareMatrix = {
  fare_matrix_id: string;
  corridor_id: string;
  operator_id?: string;
  currency: string;
  effective_date: string;
  source: string;
  sample?: boolean;
  entries: Array<{
    from_stop_id: string;
    to_stop_id: string;
    fare_npr: number;
    sample?: boolean;
  }>;
  discount_categories: unknown[];
};

export async function loadOperators(): Promise<Map<string, Operator>> {
  const dir = path.join(ROOT, "data/operators");
  const files = await listJsonFiles(dir);
  const map = new Map<string, Operator>();
  for (const f of files) {
    const op = await readJsonFile<Operator>(f);
    map.set(op.operator_id, op);
  }
  return map;
}

export async function loadStops(): Promise<Map<string, Stop>> {
  const dir = path.join(ROOT, "data/stops");
  const files = await listJsonFiles(dir);
  const map = new Map<string, Stop>();
  for (const f of files) {
    const bundle = await readJsonFile<StopFile>(f);
    for (const s of bundle.stops) {
      map.set(s.stop_id, s);
    }
  }
  return map;
}

export async function loadCorridors(): Promise<Map<string, Corridor>> {
  const dir = path.join(ROOT, "data/corridors");
  const files = await listJsonFiles(dir);
  const map = new Map<string, Corridor>();
  for (const f of files) {
    const c = await readJsonFile<Corridor>(f);
    map.set(c.corridor_id, c);
  }
  return map;
}

export async function loadFareMatrices(): Promise<Map<string, FareMatrix>> {
  const dir = path.join(ROOT, "data/fares");
  const files = await listJsonFiles(dir);
  const map = new Map<string, FareMatrix>();
  for (const f of files) {
    const fm = await readJsonFile<FareMatrix>(f);
    map.set(fm.fare_matrix_id, fm);
  }
  return map;
}

export const BUNDLE_SCHEMA_VERSION = "1.0.0";