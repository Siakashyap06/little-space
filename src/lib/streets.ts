/* Nook's own map: real street and park shapes from OpenStreetMap (Overpass API),
   drawn by the app itself in its own colours — no map-tile service, no API key.
   The city is split into ~1 km cells that load as you pan and are cached on the phone. */

const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const CELL_LAT = 0.01;
const CELL_LNG = 0.013;
const CACHE_KEY = "little-space:streets:v1";
const CACHE_MAX = 24;

export type RoadKind = "major" | "minor" | "path";
export type Road = { k: RoadKind; n?: string; p: [number, number][] };
export type Area = { k: "park" | "water"; p: [number, number][] };
export type Cell = { id: string; roads: Road[]; areas: Area[] };

const MAJOR = /^(motorway|trunk|primary|secondary)(_link)?$/;
const MINOR = /^(tertiary|residential|unclassified|living_street|service)$/;

export const cellId = (lat: number, lng: number) => `${Math.floor(lat / CELL_LAT)}:${Math.floor(lng / CELL_LNG)}`;

export function cellsIn(s: number, w: number, n: number, e: number) {
  const out: string[] = [];
  for (let a = Math.floor(s / CELL_LAT); a <= Math.floor(n / CELL_LAT); a++)
    for (let b = Math.floor(w / CELL_LNG); b <= Math.floor(e / CELL_LNG); b++) out.push(`${a}:${b}`);
  return out;
}

/* ---- phone cache (best effort) ---- */
let mem: Record<string, Cell> | null = null;
function cache() {
  if (mem) return mem;
  try {
    mem = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    mem = {};
  }
  return mem!;
}
function remember(c: Cell) {
  const all = cache();
  all[c.id] = c;
  const ids = Object.keys(all);
  if (ids.length > CACHE_MAX) ids.slice(0, ids.length - CACHE_MAX).forEach((id) => delete all[id]);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: keep in memory only */
  }
}
export const cachedCell = (id: string): Cell | undefined => cache()[id];

const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

type OsmWay = { type: string; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] };

export async function fetchCell(id: string): Promise<Cell> {
  const hit = cachedCell(id);
  if (hit) return hit;
  const [a, b] = id.split(":").map(Number);
  // a small overlap so streets don't stop short at cell edges
  const s = a * CELL_LAT - 0.0006, n = (a + 1) * CELL_LAT + 0.0006;
  const w = b * CELL_LNG - 0.0008, e = (b + 1) * CELL_LNG + 0.0008;
  const box = `(${s},${w},${n},${e})`;
  const q = `[out:json][timeout:25];(
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|pedestrian|footway)(_link)?$"]${box};
    way["leisure"~"^(park|garden|playground|pitch)$"]${box};
    way["natural"="water"]${box};
  );out geom;`;
  let lastErr: unknown;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { elements: OsmWay[] };
      const cell: Cell = { id, roads: [], areas: [] };
      for (const el of json.elements) {
        const g = el.geometry;
        if (!g || g.length < 2) continue;
        const p = g.map((x) => [r5(x.lat), r5(x.lon)] as [number, number]);
        const t = el.tags || {};
        if (t.highway) {
          if (t.highway === "service" && t.service) continue; // driveways, parking aisles
          const k: RoadKind = MAJOR.test(t.highway) ? "major" : MINOR.test(t.highway) ? "minor" : "path";
          cell.roads.push({ k, n: k === "path" ? undefined : t.name, p });
        } else if (t.leisure) cell.areas.push({ k: "park", p });
        else if (t.natural === "water") cell.areas.push({ k: "water", p });
      }
      remember(cell);
      return cell;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}
