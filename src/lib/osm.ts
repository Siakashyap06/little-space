/* Real cafés from OpenStreetMap (Overpass API) — free, no key.
   Crowd data for these starts empty: it fills in as people share updates. */
import { distanceM, type Cafe, type FeatureId } from "./data";

const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const DAY = ["su", "mo", "tu", "we", "th", "fr", "sa"];

type OsmEl = { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/** Very small opening_hours parser: handles "Mo-Fr 07:00-19:00; Sa,Su 08:00-18:00", "24/7", "Mo-Su 08:00-22:00".
 *  Returns per-weekday [open, close) in hours, or null when the format is unknown. */
export function parseHours(s?: string): ([number, number] | null)[] | null {
  if (!s) return null;
  if (s.trim() === "24/7") return Array(7).fill([0, 24]);
  const out: ([number, number] | null)[] = Array(7).fill(null);
  let matched = false;
  for (const part of s.split(";")) {
    const m = part.trim().match(/^([A-Za-z,\- ]+)?\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
    if (!m) continue;
    const open = +m[2] + +m[3] / 60;
    let close = +m[4] + +m[5] / 60;
    if (close <= open) close += 24;
    const days = new Set<number>();
    const spec = (m[1] ?? "Mo-Su").toLowerCase().replace(/\s/g, "");
    for (const chunk of spec.split(",")) {
      const [a, b] = chunk.split("-").map((d) => DAY.indexOf(d.slice(0, 2)));
      if (a < 0) continue;
      if (b === undefined || b < 0) days.add(a);
      else for (let i = a; ; i = (i + 1) % 7) {
        days.add(i);
        if (i === b) break;
      }
    }
    days.forEach((d) => (out[d] = [open, Math.min(close, 24)]));
    matched = true;
  }
  return matched ? out : null;
}

function features(t: Record<string, string>): FeatureId[] {
  const f: FeatureId[] = [];
  if (/wlan|wifi|yes|terminal/.test(t.internet_access ?? "") && t.internet_access !== "no") f.push("wifi");
  if (t["socket:*"] || t.power_supply === "yes" || t.sockets) f.push("outlets");
  if (t.dog === "yes") f.push("dog");
  if (/tea/.test(t.cuisine ?? "")) f.push("tea");
  if (/sandwich|breakfast|bagel|brunch|food/.test(t.cuisine ?? "") || t.food === "yes") f.push("food");
  if (/bakery|pastry|donut|cake|croissant/.test(t.cuisine ?? "")) f.push("pastries");
  if (t.outdoor_seating === "yes") f.push("groups");
  return f;
}

function toCafe(el: OsmEl, origin: { lat: number; lng: number }, area: string): Cafe | null {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (!t.name || lat == null || lng == null) return null;
  const hours = parseHours(t.opening_hours);
  const today = hours?.[new Date().getDay()] ?? null;
  const d = distanceM(origin, { lat, lng }) * 1.25;
  const address = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ") || "Address not listed";
  const amenities = [
    t.internet_access && t.internet_access !== "no" ? "Wi-Fi" : null,
    t.outdoor_seating === "yes" ? "Outdoor seating" : null,
    t.takeaway === "only" ? "Takeaway only" : null,
  ].filter(Boolean) as string[];
  return {
    id: `osm-${el.type}-${el.id}`,
    name: t.name,
    short: t.name.length > 14 ? t.name.split(/\s+/).slice(0, 2).join(" ") : t.name,
    code: t.name.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase().padEnd(4, "X"),
    address,
    neighborhood: area,
    photo: "",
    walkMin: Math.max(1, Math.round(d / 80)),
    miles: Math.max(0.1, Math.round((d / 1609) * 10) / 10),
    open: today ? today[0] : 0,
    close: today ? today[1] : 24,
    hoursKnown: !!hours,
    hoursText: t.opening_hours,
    amenities: amenities.length ? amenities : ["Café"],
    lat,
    lng,
    typical: Array.from({ length: 7 }, () => Array(24).fill(0)),
    seed: { crowd: "quiet", seating: "some", noise: "conversational", minutesAgo: 0 },
    menu: [],
    reviews: [],
    rewards: [],
    features: features(t),
    live: true,
    website: t.website || t["contact:website"],
  };
}

/** Real cafés within `radius` metres of a point, nearest first. */
export async function fetchCafesNear(center: { lat: number; lng: number }, area: string, radius = 900, limit = 40): Promise<Cafe[]> {
  const q = `[out:json][timeout:20];(node["amenity"="cafe"](around:${radius},${center.lat},${center.lng});way["amenity"="cafe"](around:${radius},${center.lat},${center.lng}););out center ${limit * 2};`;
  let lastErr: unknown;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, { method: "POST", body: new URLSearchParams({ data: q }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { elements: OsmEl[] };
      return json.elements
        .map((e) => toCafe(e, center, area))
        .filter((c): c is Cafe => !!c)
        .sort((a, b) => distanceM(center, a) - distanceM(center, b))
        .slice(0, limit);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
