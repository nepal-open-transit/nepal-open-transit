export const NEPAL_LAT_MIN = 26.3;
export const NEPAL_LAT_MAX = 30.5;
export const NEPAL_LON_MIN = 80.0;
export const NEPAL_LON_MAX = 88.2;

export function isInNepalBoundingBox(lat: number, lon: number): boolean {
  return (
    lat >= NEPAL_LAT_MIN &&
    lat <= NEPAL_LAT_MAX &&
    lon >= NEPAL_LON_MIN &&
    lon <= NEPAL_LON_MAX
  );
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;

export function hasDevanagari(text: string): boolean {
  return DEVANAGARI_RE.test(text);
}