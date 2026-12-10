import type { Cafe, Crowd, FeatureId, MenuItem, Noise, Seating } from "./data";

/* Other neighbourhoods, drawn the same way as the Lower East Side.
   The street grids are simplified (MVP map data); the café names and addresses are real places,
   while their crowd levels, hours and menus are sample data. */

export type AreaGrid = {
  id: string;
  name: string;
  /** centre of the drawn grid */
  lat: number;
  lng: number;
  /** metres between rows (streets) and columns (avenues), and grid rotation */
  block: number;
  ave: number;
  deg: number;
  /** street names, north → south (rows 0…) */
  streets: string[];
  /** avenue names, west → east (cols 0…) */
  avenues: string[];
  /** parks as [col0, row0, col1, row1] */
  parks?: [number, number, number, number][];
};

export const GRIDS: AreaGrid[] = [
  {
    id: "ev", name: "East Village", lat: 40.7268, lng: -73.9838, block: 80, ave: 230, deg: 29,
    streets: ["E 12th St", "E 11th St", "E 10th St", "E 9th St", "St Marks Pl", "E 7th St", "E 6th St", "E 5th St", "E 4th St", "E 3rd St"],
    avenues: ["3rd Ave", "2nd Ave", "1st Ave", "Avenue A", "Avenue B", "Avenue C"],
    parks: [[3.1, 2.1, 3.9, 4.9]],
  },
  {
    id: "union", name: "Union Square", lat: 40.7362, lng: -73.9905, block: 80, ave: 170, deg: 29,
    streets: ["E 20th St", "E 19th St", "E 18th St", "E 17th St", "E 16th St", "E 15th St", "E 14th St", "E 13th St", "E 12th St"],
    avenues: ["5th Ave", "Broadway", "Park Ave S", "Irving Pl", "3rd Ave"],
    parks: [[1.1, 3.1, 1.9, 5.9]],
  },
  {
    id: "gv", name: "Greenwich Village", lat: 40.7306, lng: -73.9998, block: 105, ave: 100, deg: 29,
    streets: ["Waverly Pl", "W 4th St", "W 3rd St", "Bleecker St"],
    avenues: ["6th Ave", "MacDougal St", "Sullivan St", "Thompson St", "LaGuardia Pl"],
    parks: [[1.1, 0.1, 4.6, 0.9]],
  },
  {
    id: "soho", name: "SoHo", lat: 40.7236, lng: -74.0008, block: 115, ave: 88, deg: 29,
    streets: ["W Houston St", "Prince St", "Spring St", "Broome St", "Grand St"],
    avenues: ["6th Ave", "Thompson St", "W Broadway", "Wooster St", "Greene St", "Mercer St", "Broadway", "Crosby St", "Lafayette St"],
  },
  {
    id: "chinatown", name: "Chinatown", lat: 40.7158, lng: -73.9968, block: 95, ave: 95, deg: 29,
    streets: ["Grand St", "Hester St", "Canal St", "Bayard St", "Pell St", "Worth St"],
    avenues: ["Baxter St", "Mulberry St", "Mott St", "Elizabeth St", "Bowery"],
    parks: [[0.1, 3.1, 0.9, 4.9]],
  },
  {
    id: "wburg", name: "Williamsburg", lat: 40.7178, lng: -73.9595, block: 85, ave: 110, deg: 29,
    streets: ["N 9th St", "N 8th St", "N 7th St", "N 6th St", "N 5th St", "N 4th St", "N 3rd St", "Metropolitan Ave", "Grand St"],
    avenues: ["Kent Ave", "Wythe Ave", "Berry St", "Bedford Ave", "Driggs Ave", "Roebling St", "Havemeyer St"],
  },
];

/** lat/lng of a (col, row) position on an area's grid; cols go east, rows go south */
export function areaLatLng(g: AreaGrid, col: number, row: number) {
  const c = col - (g.avenues.length - 1) / 2;
  const rr = row - (g.streets.length - 1) / 2;
  const r = (g.deg * Math.PI) / 180;
  const east = c * g.ave * Math.cos(r) - rr * g.block * Math.sin(r);
  const north = -c * g.ave * Math.sin(r) - rr * g.block * Math.cos(r);
  return { lat: g.lat + north / 111_320, lng: g.lng + east / (111_320 * Math.cos((g.lat * Math.PI) / 180)) };
}

/* ---- sample data helpers ---- */
const Q = 0.18, S = 0.39, B = 0.63;
type Shape = "morning" | "allday" | "afternoon" | "late";
const SHAPES: Record<Shape, Partial<Record<number, number>>> = {
  morning: { 7: S, 8: B, 9: B, 10: S, 11: S, 12: S, 13: Q, 14: Q, 15: Q, 16: Q, 17: Q, 18: Q },
  allday: { 8: Q, 9: S, 10: S, 11: B, 12: B, 13: B, 14: S, 15: S, 16: S, 17: Q, 18: Q, 19: Q },
  afternoon: { 8: Q, 9: Q, 10: Q, 11: S, 12: S, 13: B, 14: B, 15: B, 16: S, 17: S, 18: Q, 19: Q, 20: Q },
  late: { 10: Q, 11: Q, 12: S, 13: S, 14: S, 15: S, 16: S, 17: B, 18: B, 19: B, 20: S, 21: S, 22: Q },
};
const WEEK = [1.1, 0.9, 0.95, 1, 1, 1.05, 1.15];
function week(shape: Shape) {
  return WEEK.map((w) => Array.from({ length: 24 }, (_, h) => Math.max(0, Math.min(0.92, +((SHAPES[shape][h] ?? 0) * w).toFixed(2)))));
}

const PHOTOS = ["fern-tile", "orchard-reading-room", "norfolk-tea", "granary", "canopy", "little-delancey", "halftone", "grand-street-grind", "suffolk-social", "paper-lantern", "stanton-kitchen", "hester-house", "long-table", "brass-tap", "night-owl", "acro"];

const MENUS: Record<"coffee" | "bakery" | "tea", MenuItem[]> = {
  coffee: [
    { name: "Cortado", kind: "drink", price: "$4.75", note: "Most ordered" },
    { name: "Iced oat latte", kind: "drink", price: "$6.25", note: "Staff pick" },
    { name: "Almond croissant", kind: "food", price: "$4.50", note: "Goes fast" },
  ],
  bakery: [
    { name: "Drip coffee", kind: "drink", price: "$3.50", note: "Most ordered" },
    { name: "Seasonal pastry", kind: "food", price: "$5.00", note: "Baked in-house" },
    { name: "Latte", kind: "drink", price: "$5.50", note: "Staff pick" },
  ],
  tea: [
    { name: "Milk tea", kind: "drink", price: "$4.50", note: "Most ordered" },
    { name: "Egg tart", kind: "food", price: "$2.75", note: "Classic" },
    { name: "Iced lemon tea", kind: "drink", price: "$4.00", note: "Staff pick" },
  ],
};

type Spot = {
  id: string; name: string; short: string; address: string; col: number; row: number;
  open: number; close: number; shape: Shape; kind: keyof typeof MENUS;
  crowd: Crowd; features: FeatureId[]; amenities: string[];
};

const SEATING: Record<Crowd, Seating> = { quiet: "plenty", moderate: "some", busy: "none" };
const NOISE: Record<Crowd, Noise> = { quiet: "quiet", moderate: "conversational", busy: "loud" };

const SPOTS: Record<string, Spot[]> = {
  ev: [
    { id: "abraco", name: "Abraço", short: "Abraço", address: "81 E 7th St", col: 2.5, row: 5, open: 8, close: 18, shape: "morning", kind: "coffee", crowd: "busy", features: ["pastries", "groups"], amenities: ["Espresso bar", "Pastries"] },
    { id: "ninth-street-espresso", name: "Ninth Street Espresso", short: "Ninth St", address: "700 E 9th St", col: 5, row: 3, open: 7, close: 19, shape: "morning", kind: "coffee", crowd: "quiet", features: ["wifi", "laptop", "window"], amenities: ["Wi-Fi", "Window seats"] },
    { id: "hi-collar", name: "Hi-Collar", short: "Hi-Collar", address: "214 E 10th St", col: 1.5, row: 2, open: 11, close: 23, shape: "late", kind: "coffee", crowd: "moderate", features: ["food", "groups"], amenities: ["Open late", "Food"] },
    { id: "ost-cafe", name: "Ost Café", short: "Ost", address: "441 E 12th St", col: 3, row: 0, open: 8, close: 20, shape: "allday", kind: "coffee", crowd: "quiet", features: ["wifi", "outlets", "laptop", "pastries"], amenities: ["Wi-Fi", "Outlets"] },
    { id: "coffee-project-ny", name: "Coffee Project New York", short: "Coffee Project", address: "239 E 5th St", col: 0.5, row: 7, open: 8, close: 19, shape: "afternoon", kind: "coffee", crowd: "moderate", features: ["pastries", "window"], amenities: ["Specialty coffee"] },
    { id: "mud-coffee", name: "Mud Coffee", short: "Mud", address: "307 E 9th St", col: 1.5, row: 3.4, open: 8, close: 22, shape: "allday", kind: "coffee", crowd: "busy", features: ["food", "groups", "dog"], amenities: ["Garden", "Food"] },
  ],
  union: [
    { id: "irving-farm", name: "Irving Farm", short: "Irving Farm", address: "71 Irving Pl", col: 3, row: 1.4, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "moderate", features: ["wifi", "food", "pastries"], amenities: ["Wi-Fi", "Food"] },
    { id: "daily-provisions", name: "Daily Provisions", short: "Daily Provisions", address: "103 E 19th St", col: 2.4, row: 1, open: 7, close: 21, shape: "morning", kind: "bakery", crowd: "busy", features: ["food", "pastries", "groups"], amenities: ["Bakery", "Food"] },
    { id: "breads-bakery", name: "Breads Bakery", short: "Breads", address: "18 E 16th St", col: 0.5, row: 4, open: 7, close: 20, shape: "allday", kind: "bakery", crowd: "moderate", features: ["pastries", "food"], amenities: ["Bakery"] },
    { id: "joe-coffee-13th", name: "Joe Coffee", short: "Joe", address: "9 E 13th St", col: 0.4, row: 7, open: 7, close: 19, shape: "morning", kind: "coffee", crowd: "quiet", features: ["wifi", "laptop", "outlets"], amenities: ["Wi-Fi", "Outlets"] },
    { id: "think-coffee-4th", name: "Think Coffee", short: "Think", address: "123 4th Ave", col: 1.6, row: 7.5, open: 7, close: 21, shape: "afternoon", kind: "coffee", crowd: "quiet", features: ["wifi", "outlets", "laptop", "groups"], amenities: ["Wi-Fi", "Big tables"] },
  ],
  gv: [
    { id: "caffe-reggio", name: "Caffe Reggio", short: "Reggio", address: "119 MacDougal St", col: 1, row: 2.5, open: 9, close: 23, shape: "late", kind: "coffee", crowd: "moderate", features: ["food", "pastries", "groups"], amenities: ["Historic", "Open late"] },
    { id: "third-rail-coffee", name: "Third Rail Coffee", short: "Third Rail", address: "240 Sullivan St", col: 2, row: 1.5, open: 7, close: 18, shape: "morning", kind: "coffee", crowd: "busy", features: ["pastries"], amenities: ["Espresso bar"] },
    { id: "joe-coffee-waverly", name: "Joe Coffee", short: "Joe", address: "141 Waverly Pl", col: -0.4, row: 0, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "quiet", features: ["wifi", "window", "pastries"], amenities: ["Wi-Fi", "Corner windows"] },
    { id: "porto-rico", name: "Porto Rico Importing Co.", short: "Porto Rico", address: "201 Bleecker St", col: 0.5, row: 3, open: 8, close: 20, shape: "allday", kind: "coffee", crowd: "quiet", features: ["tea"], amenities: ["Beans & tea"] },
    { id: "grey-dog-carmine", name: "The Grey Dog", short: "Grey Dog", address: "49 Carmine St", col: -0.4, row: 3, open: 8, close: 22, shape: "allday", kind: "coffee", crowd: "moderate", features: ["food", "groups", "dog"], amenities: ["Food", "Big tables"] },
  ],
  soho: [
    { id: "ground-support", name: "Ground Support", short: "Ground Support", address: "399 W Broadway", col: 2, row: 2.5, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "busy", features: ["wifi", "food", "pastries"], amenities: ["Wi-Fi", "Food"] },
    { id: "dominique-ansel", name: "Dominique Ansel Bakery", short: "Dominique Ansel", address: "189 Spring St", col: 0.6, row: 2, open: 8, close: 19, shape: "morning", kind: "bakery", crowd: "busy", features: ["pastries", "groups"], amenities: ["Bakery", "Garden"] },
    { id: "balthazar-bakery", name: "Balthazar Bakery", short: "Balthazar", address: "80 Spring St", col: 6.6, row: 2, open: 7, close: 19, shape: "morning", kind: "bakery", crowd: "moderate", features: ["pastries", "food"], amenities: ["Bakery"] },
    { id: "la-colombe-lafayette", name: "La Colombe", short: "La Colombe", address: "270 Lafayette St", col: 8, row: 1, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "quiet", features: ["wifi", "laptop", "window"], amenities: ["Wi-Fi", "Draft latte"] },
    { id: "saturdays-nyc", name: "Saturdays NYC", short: "Saturdays", address: "31 Crosby St", col: 7, row: 3.5, open: 8, close: 19, shape: "afternoon", kind: "coffee", crowd: "quiet", features: ["dog", "window"], amenities: ["Backyard"] },
  ],
  chinatown: [
    { id: "kam-hing", name: "Kam Hing Coffee Shop", short: "Kam Hing", address: "119 Baxter St", col: 0, row: 1.5, open: 7, close: 19, shape: "morning", kind: "tea", crowd: "moderate", features: ["pastries", "tea"], amenities: ["Sponge cake", "Cash only"] },
    { id: "mei-lai-wah", name: "Mei Lai Wah", short: "Mei Lai Wah", address: "64 Bayard St", col: 2.5, row: 3, open: 7, close: 20, shape: "allday", kind: "tea", crowd: "busy", features: ["pastries", "food"], amenities: ["Bakery"] },
    { id: "nom-wah", name: "Nom Wah Tea Parlor", short: "Nom Wah", address: "13 Doyers St", col: 3.4, row: 4.2, open: 10, close: 21, shape: "afternoon", kind: "tea", crowd: "moderate", features: ["food", "tea", "groups"], amenities: ["Dim sum", "Tea"] },
    { id: "fong-on", name: "Fong On", short: "Fong On", address: "81 Division St", col: 4.3, row: 4.8, open: 11, close: 19, shape: "afternoon", kind: "tea", crowd: "quiet", features: ["tea", "food"], amenities: ["Tofu pudding"] },
    { id: "golden-steamer", name: "Golden Steamer", short: "Golden Steamer", address: "143 Mott St", col: 2, row: 0.5, open: 7, close: 19, shape: "morning", kind: "tea", crowd: "quiet", features: ["food", "pastries"], amenities: ["Bao", "Takeaway"] },
  ],
  wburg: [
    { id: "partners-coffee-wburg", name: "Partners Coffee", short: "Partners", address: "125 N 6th St", col: 2.5, row: 3, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "busy", features: ["wifi", "laptop", "pastries", "groups"], amenities: ["Wi-Fi", "Big room"] },
    { id: "blue-bottle-wburg", name: "Blue Bottle Coffee", short: "Blue Bottle", address: "76 N 4th St", col: 1.5, row: 5, open: 7, close: 18, shape: "morning", kind: "coffee", crowd: "moderate", features: ["pastries", "window"], amenities: ["Roastery"] },
    { id: "devocion", name: "Devoción", short: "Devoción", address: "69 Grand St", col: 0.5, row: 8, open: 7, close: 19, shape: "allday", kind: "coffee", crowd: "quiet", features: ["wifi", "laptop", "outlets", "window"], amenities: ["Skylight", "Plants", "Wi-Fi"] },
    { id: "sweatshop", name: "Sweatshop", short: "Sweatshop", address: "232 Metropolitan Ave", col: 4.5, row: 7, open: 7, close: 18, shape: "morning", kind: "coffee", crowd: "moderate", features: ["food", "pastries"], amenities: ["Toast", "Espresso"] },
    { id: "oslo-coffee", name: "Oslo Coffee Roasters", short: "Oslo", address: "133 Roebling St", col: 5, row: 5.2, open: 7, close: 18, shape: "morning", kind: "coffee", crowd: "quiet", features: ["dog", "window"], amenities: ["Roastery"] },
    { id: "cafe-mogador-wburg", name: "Café Mogador", short: "Mogador", address: "133 Wythe Ave", col: 1, row: 1, open: 9, close: 23, shape: "late", kind: "coffee", crowd: "moderate", features: ["food", "groups"], amenities: ["Food", "Open late"] },
  ],
};

export const AREA_CAFES: Cafe[] = GRIDS.flatMap((g) =>
  (SPOTS[g.id] ?? []).map((s, i): Cafe => {
    const p = areaLatLng(g, s.col, s.row);
    const dx = (s.col - (g.avenues.length - 1) / 2) * g.ave;
    const dy = (s.row - (g.streets.length - 1) / 2) * g.block;
    const m = Math.hypot(dx, dy) * 1.2 + 120;
    return {
      id: s.id,
      name: s.name,
      short: s.short,
      code: s.id.replace(/[^a-z]/g, "").slice(0, 4).toUpperCase(),
      address: s.address,
      neighborhood: g.name,
      photo: `cafes/${PHOTOS[(i * 5 + g.id.length) % PHOTOS.length]}.jpg`,
      walkMin: Math.max(2, Math.round(m / 80)),
      miles: Math.max(0.1, Math.round((m / 1609) * 10) / 10),
      open: s.open,
      close: s.close,
      amenities: s.amenities,
      ...p,
      typical: week(s.shape),
      seed: { crowd: s.crowd, seating: SEATING[s.crowd], noise: NOISE[s.crowd], minutesAgo: 4 + ((i * 7) % 23) },
      rewards: [],
      menu: MENUS[s.kind],
      reviews: [],
      features: s.features,
    };
  }),
);
