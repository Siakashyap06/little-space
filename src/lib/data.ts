import { AREA_CAFES, GRIDS } from "./areas";

export type Crowd = "quiet" | "moderate" | "busy";
export type Seating = "plenty" | "some" | "none";
export type Noise = "quiet" | "conversational" | "loud";

export type Reward = {
  id: string;
  title: string;
  detail: string;
  points: number;
  /** compact label for the details perk row */
  short?: string;
  /** headline on the redemption screen */
  ready?: string;
};

export type Cafe = {
  id: string;
  name: string;
  short: string;
  code: string;
  address: string;
  neighborhood: string;
  photo: string;
  walkMin: number;
  miles: number;
  /** opening hours in 24h, [open, close) */
  open: number;
  close: number;
  amenities: string[];
  /** location on the map */
  lat: number;
  lng: number;
  /** typical occupancy per weekday (0 = Sun) per hour, 0–1 */
  typical: number[][];
  seed: { crowd: Crowd; seating: Seating; noise: Noise; minutesAgo: number };
  rewards: Reward[];
  /** what regulars order */
  menu: MenuItem[];
  reviews: Review[];
  /** filterable features */
  features: FeatureId[];
  /** real café loaded from OpenStreetMap: no seeded crowd data, photos or rewards */
  live?: boolean;
  hoursKnown?: boolean;
  hoursText?: string;
  website?: string;
};

export type FeatureId = "wifi" | "outlets" | "laptop" | "quiet" | "window" | "groups" | "food" | "pastries" | "tea" | "dog";
export const FEATURES: { id: FeatureId; label: string }[] = [
  { id: "wifi", label: "Wi-Fi" },
  { id: "outlets", label: "Outlets" },
  { id: "laptop", label: "Laptop-friendly" },
  { id: "window", label: "Window seats" },
  { id: "groups", label: "Good for groups" },
  { id: "food", label: "Food" },
  { id: "pastries", label: "Pastries" },
  { id: "tea", label: "Tea" },
  { id: "dog", label: "Dog-friendly" },
];

/** Neighbourhoods people can jump the map to. Cafés currently exist only in the Lower East Side. */
export const AREAS: { id: string; name: string; lat: number; lng: number }[] = [
  { id: "les", name: "Lower East Side", lat: 0, lng: 0 },
  { id: "ev", name: "East Village", lat: 40.7265, lng: -73.9815 },
  { id: "union", name: "Union Square", lat: 40.7359, lng: -73.9911 },
  { id: "gv", name: "Greenwich Village", lat: 40.7336, lng: -74.0027 },
  { id: "soho", name: "SoHo", lat: 40.7233, lng: -74.003 },
  { id: "chinatown", name: "Chinatown", lat: 40.7158, lng: -73.997 },
  { id: "wburg", name: "Williamsburg", lat: 40.7081, lng: -73.9571 },
];

export type Review = { name: string; stars: number; when: string; text: string };

export type MenuItem = { name: string; kind: "drink" | "food"; price: string; note: string };

/* Lower East Side street grid (Manhattan grid ≈ 29° off true north).
   col: 0 = Ludlow, -1 = Orchard, 1 = Essex, 2 = Norfolk …  row: 0 = E Houston, 1 = Stanton, 2 = Rivington, 3 = Delancey … */
const GRID = { lat: 40.72223, lng: -73.98742, block: 122, ave: 120, deg: 29 };
export function gridToLatLng(col: number, row: number) {
  const r = (GRID.deg * Math.PI) / 180;
  const east = col * GRID.ave * Math.cos(r) - row * GRID.block * Math.sin(r);
  const north = -col * GRID.ave * Math.sin(r) - row * GRID.block * Math.cos(r);
  return { lat: GRID.lat + north / 111_320, lng: GRID.lng + east / (111_320 * Math.cos((GRID.lat * Math.PI) / 180)) };
}
export const GRID_STREETS = ["E 1st St", "E Houston St", "Stanton St", "Rivington St", "Delancey St", "Broome St", "Grand St", "Hester St"]; // rows -1…6
export const GRID_AVENUES = ["Chrystie St", "Forsyth St", "Eldridge St", "Allen St", "Orchard St", "Ludlow St", "Essex St", "Norfolk St", "Suffolk St", "Clinton St"]; // cols -5…4

const H = 24;
/** Build a typical-week curve from a base daily shape + weekday weights. */
function week(shape: Partial<Record<number, number>>, weights: number[]): number[][] {
  return weights.map((w) =>
    Array.from({ length: H }, (_, h) => {
      const v = shape[h] ?? 0;
      return Math.max(0, Math.min(0.92, +(v * w).toFixed(2)));
    }),
  );
}

// Levels mirror the Figma chart: quiet ≈ .18, steady ≈ .39, busy ≈ .63
const Q = 0.18, S = 0.39, B = 0.63;

export const CAFES: Cafe[] = [
  {
    id: "acro",
    name: "Acro Coffee",
    short: "Acro",
    code: "ACRO",
    address: "168 Ludlow St",
    neighborhood: "Lower East Side",
    photo: "cafes/acro.jpg",
    walkMin: 5,
    miles: 0.2,
    open: 7,
    close: 20,
    amenities: ["Wi-Fi"],
    ...gridToLatLng(0, 0.45),
    typical: week(
      { 7: 0.1, 8: Q, 9: S, 10: Q, 11: S, 12: B, 13: B, 14: S, 15: S, 16: Q, 17: Q },
      [0.85, 1, 1, 1, 1, 1.1, 1.05],
    ),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 8 },
    menu: [
      { name: "Oat cortado", kind: "drink", price: "$5.25", note: "Most ordered" },
      { name: "Cardamom bun", kind: "food", price: "$4.75", note: "Baked in-house" },
      { name: "Iced hojicha latte", kind: "drink", price: "$6.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Maya R.", stars: 5, when: "3 days ago", text: "Big windows, quiet after 3. The oat cortado is the best on Ludlow." },
      { name: "Jordan T.", stars: 4, when: "1 week ago", text: "Gets packed at lunch, but I always find a seat by the window mid-afternoon." },
      { name: "Priya S.", stars: 5, when: "2 weeks ago", text: "Reliable Wi-Fi and nobody rushes you. My go-to study spot." },
    ],
    features: ["wifi", "outlets", "laptop", "window", "pastries"],
    rewards: [
      { id: "acro-upgrade", title: "Complimentary size upgrade", short: "Size upgrade", ready: "Your upgrade is ready.", detail: "Tue–Thu, 3–5 PM · With drink purchase", points: 100 },
      { id: "acro-espresso", title: "Espresso on the house", short: "Free espresso", ready: "Your espresso is ready.", detail: "One espresso, made just for you", points: 200 },
      { id: "acro-coffee", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "fern-tile",
    name: "Fern & Tile",
    short: "Fern & Tile",
    code: "FERN",
    address: "92 Stanton St",
    neighborhood: "Lower East Side",
    photo: "cafes/fern-tile.jpg",
    walkMin: 8,
    miles: 0.4,
    open: 7,
    close: 19,
    amenities: ["Wi-Fi", "Outlets"],
    ...gridToLatLng(-0.5, 1),
    typical: week(
      { 7: Q, 8: S, 9: S, 10: Q, 11: Q, 12: S, 13: S, 14: Q, 15: Q, 16: Q, 17: S, 18: Q },
      [0.9, 1, 0.95, 0.95, 1, 1.1, 1.1],
    ),
    seed: { crowd: "quiet", seating: "plenty", noise: "quiet", minutesAgo: 14 },
    menu: [
      { name: "Single-origin pour-over", kind: "drink", price: "$5.50", note: "Most ordered" },
      { name: "Avocado toast", kind: "food", price: "$11.00", note: "Good for lunch" },
      { name: "Honey lavender latte", kind: "drink", price: "$6.25", note: "Staff pick" },
    ],
    reviews: [
      { name: "Ethan K.", stars: 5, when: "2 days ago", text: "So calm in the mornings. Outlets along the bench seats." },
      { name: "Leah M.", stars: 4, when: "1 week ago", text: "Pour-over is excellent. Can get chilly by the door." },
      { name: "Sam O.", stars: 5, when: "3 weeks ago", text: "Plants everywhere, soft music, perfect for reading." },
    ],
    features: ["wifi", "outlets", "laptop", "quiet", "window", "food"],
    rewards: [
      { id: "fern-pastry", title: "Half-price pastry", detail: "Any pastry · With drink purchase", points: 80 },
      { id: "fern-pourover", title: "Pour-over upgrade", detail: "Swap drip for a single-origin pour-over", points: 150 },
      { id: "fern-coffee", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "brass-tap",
    name: "Brass Tap Espresso",
    short: "Brass Tap",
    code: "BRSS",
    address: "131 Orchard St",
    neighborhood: "Lower East Side",
    photo: "cafes/brass-tap.jpg",
    walkMin: 4,
    miles: 0.2,
    open: 7,
    close: 20,
    amenities: ["Espresso bar", "Standing room"],
    ...gridToLatLng(-1, 2.5),
    typical: week(
      { 7: S, 8: B, 9: 0.8, 10: B, 11: B, 12: 0.85, 13: 0.8, 14: B, 15: B, 16: S, 17: B, 18: S, 19: Q },
      [0.8, 1, 1, 1, 1.05, 1.1, 1],
    ),
    seed: { crowd: "busy", seating: "none", noise: "loud", minutesAgo: 3 },
    menu: [
      { name: "Double espresso", kind: "drink", price: "$4.00", note: "Most ordered" },
      { name: "Ham & gruyère croissant", kind: "food", price: "$7.50", note: "Grab-and-go" },
      { name: "Espresso tonic", kind: "drink", price: "$6.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Chris D.", stars: 4, when: "4 days ago", text: "Fastest espresso on Orchard. Not a place to sit and work." },
      { name: "Ana L.", stars: 3, when: "1 week ago", text: "Great coffee, but standing room only most mornings." },
      { name: "Ben W.", stars: 5, when: "2 weeks ago", text: "The espresso tonic is unreal. Grab and go." },
    ],
    features: ["pastries"],
    rewards: [
      { id: "brass-shot", title: "Extra shot, free", detail: "Add a shot to any drink", points: 60 },
      { id: "brass-cortado", title: "Cortado on the house", detail: "Before 9 AM, weekdays", points: 180 },
      { id: "brass-beans", title: "10% off beans", detail: "Any 12 oz bag", points: 250 },
    ],
  },
  {
    id: "long-table",
    name: "Long Table Coffee",
    short: "Long Table",
    code: "LONG",
    address: "54 Essex St",
    neighborhood: "Lower East Side",
    photo: "cafes/long-table.jpg",
    walkMin: 7,
    miles: 0.3,
    open: 8,
    close: 21,
    amenities: ["Wi-Fi", "Outlets", "Communal table"],
    ...gridToLatLng(1, 5.45),
    typical: week(
      { 8: Q, 9: S, 10: S, 11: B, 12: B, 13: B, 14: S, 15: S, 16: S, 17: Q, 18: Q, 19: Q, 20: Q },
      [1.05, 0.95, 1, 1, 1, 1, 1.15],
    ),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 22 },
    menu: [
      { name: "Oat flat white", kind: "drink", price: "$5.50", note: "Most ordered" },
      { name: "Chocolate chip cookie", kind: "food", price: "$3.75", note: "Warm from the oven" },
      { name: "Matcha latte", kind: "drink", price: "$6.25", note: "Staff pick" },
    ],
    reviews: [
      { name: "Nina P.", stars: 5, when: "1 day ago", text: "The long table is great for working with friends. Lots of outlets." },
      { name: "Omar H.", stars: 4, when: "1 week ago", text: "Busy at noon, but the evenings are relaxed." },
      { name: "Grace L.", stars: 4, when: "3 weeks ago", text: "Good matcha, friendly staff, decent Wi-Fi." },
    ],
    features: ["wifi", "outlets", "laptop", "groups", "pastries"],
    rewards: [
      { id: "long-cookie", title: "Cookie with any drink", detail: "Chocolate chip or oat", points: 90 },
      { id: "long-latte", title: "Oat latte on the house", detail: "Any size", points: 220 },
      { id: "long-coffee", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "orchard-reading-room",
    name: "Orchard Reading Room",
    short: "Reading Room",
    code: "READ",
    address: "185 Orchard St",
    neighborhood: "Lower East Side",
    photo: "cafes/orchard-reading-room.jpg",
    walkMin: 9,
    miles: 0.4,
    open: 9,
    close: 22,
    amenities: ["Wi-Fi", "Books", "Quiet zone"],
    ...gridToLatLng(-1, 0.3),
    typical: week(
      { 9: Q, 10: Q, 11: S, 12: S, 13: S, 14: S, 15: Q, 16: S, 17: S, 18: B, 19: S, 20: Q, 21: Q },
      [1.1, 0.9, 0.9, 0.95, 1, 1.1, 1.15],
    ),
    seed: { crowd: "quiet", seating: "some", noise: "quiet", minutesAgo: 31 },
    menu: [
      { name: "Earl Grey pot for one", kind: "drink", price: "$5.00", note: "Most ordered" },
      { name: "Lemon olive oil cake", kind: "food", price: "$5.25", note: "Pairs with tea" },
      { name: "Chai latte", kind: "drink", price: "$5.75", note: "Staff pick" },
    ],
    reviews: [
      { name: "Isabel C.", stars: 5, when: "3 days ago", text: "Velvet booths and actual books. Feels like a library with tea." },
      { name: "Tom B.", stars: 5, when: "2 weeks ago", text: "Quietest place in the neighborhood before 6 PM." },
      { name: "Zoe F.", stars: 4, when: "1 month ago", text: "Lovely, but fills up after work." },
    ],
    features: ["wifi", "quiet", "tea"],
    rewards: [
      { id: "read-tea", title: "Pot of tea for one", detail: "Any loose-leaf tea", points: 120 },
      { id: "read-book", title: "$5 off any used book", detail: "From the front shelves", points: 200 },
      { id: "read-coffee", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "norfolk-tea",
    name: "Norfolk Tea & Coffee",
    short: "Norfolk Tea",
    code: "NRFK",
    address: "112 Norfolk St",
    neighborhood: "Lower East Side",
    photo: "cafes/norfolk-tea.jpg",
    walkMin: 3,
    miles: 0.1,
    open: 8,
    close: 23,
    amenities: ["Window seats", "Tea bar"],
    ...gridToLatLng(2, 2.6),
    typical: week(
      { 8: Q, 9: Q, 10: Q, 11: S, 12: S, 13: Q, 14: Q, 15: Q, 16: S, 17: S, 18: S, 19: S, 20: Q, 21: Q, 22: Q },
      [1, 0.9, 0.9, 1, 1, 1.15, 1.1],
    ),
    seed: { crowd: "quiet", seating: "plenty", noise: "quiet", minutesAgo: 47 },
    menu: [
      { name: "Jasmine green tea", kind: "drink", price: "$4.50", note: "Most ordered" },
      { name: "Cheddar scone", kind: "food", price: "$4.25", note: "Baked in-house" },
      { name: "Black sesame latte", kind: "drink", price: "$6.25", note: "Staff pick" },
    ],
    reviews: [
      { name: "Kenji A.", stars: 5, when: "5 days ago", text: "Window seat with a pot of jasmine tea is my perfect afternoon." },
      { name: "Rosa V.", stars: 4, when: "2 weeks ago", text: "Small but cozy. Open late, which is rare." },
      { name: "Dev N.", stars: 5, when: "1 month ago", text: "Super calm. The cheddar scone is a must." },
    ],
    features: ["window", "tea", "quiet"],
    rewards: [
      { id: "nrfk-refill", title: "Free tea refill", detail: "Same visit, any tea", points: 50 },
      { id: "nrfk-scone", title: "Scone on the house", detail: "With any pot of tea", points: 160 },
      { id: "nrfk-coffee", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "granary",
    name: "The Granary",
    short: "Granary",
    code: "GRNY",
    address: "102 Rivington St",
    neighborhood: "Lower East Side",
    photo: "cafes/granary.jpg",
    walkMin: 2,
    miles: 0.1,
    open: 7,
    close: 19,
    amenities: ["Roastery", "Wi-Fi"],
    ...gridToLatLng(0.5, 2),
    typical: week({ 7: 0.39, 8: 0.63, 9: 0.63, 10: 0.63, 11: 0.39, 12: 0.63, 13: 0.63, 14: 0.63, 15: 0.39, 16: 0.39, 17: 0.39, 18: 0.18 }, [0.9, 1, 1, 1, 1.05, 1.1, 1.1]),
    seed: { crowd: "busy", seating: "none", noise: "loud", minutesAgo: 6 },
    menu: [
      { name: "Pour-over flight", kind: "drink", price: "$9.00", note: "Most ordered" },
      { name: "Cardamom knot", kind: "food", price: "$4.50", note: "Baked in-house" },
      { name: "Cold brew on tap", kind: "drink", price: "$5.25", note: "Staff pick" },
    ],
    reviews: [
      { name: "Mia J.", stars: 4, when: "2 days ago", text: "You can watch them roast. Loud and lively, great for a quick cup." },
      { name: "Luis G.", stars: 5, when: "1 week ago", text: "Best pour-over flight in the city." },
      { name: "Hannah E.", stars: 3, when: "3 weeks ago", text: "Amazing coffee, hard to find a seat on weekends." },
    ],
    features: ["wifi", "pastries", "groups"],
    rewards: [
      { id: "granary-0", title: "Free bean sample", detail: "Any 2 oz roast to take home", points: 80 },
      { id: "granary-1", title: "Pour-over upgrade", detail: "Swap drip for a pour-over", points: 160 },
      { id: "granary-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "canopy",
    name: "Canopy Coffee",
    short: "Canopy",
    code: "CNPY",
    address: "40 Clinton St",
    neighborhood: "Lower East Side",
    photo: "cafes/canopy.jpg",
    walkMin: 6,
    miles: 0.3,
    open: 8,
    close: 19,
    amenities: ["Wi-Fi", "Plants", "Quiet zone"],
    ...gridToLatLng(4, 1.4),
    typical: week({ 8: 0.18, 9: 0.18, 10: 0.39, 11: 0.39, 12: 0.39, 13: 0.18, 14: 0.18, 15: 0.18, 16: 0.18, 17: 0.18, 18: 0.18 }, [1.1, 0.9, 0.9, 0.9, 1, 1.1, 1.2]),
    seed: { crowd: "quiet", seating: "plenty", noise: "quiet", minutesAgo: 18 },
    menu: [
      { name: "Rose cardamom latte", kind: "drink", price: "$6.50", note: "Most ordered" },
      { name: "Banana bread", kind: "food", price: "$4.25", note: "Gluten-free option" },
      { name: "Matcha tonic", kind: "drink", price: "$6.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Ari S.", stars: 5, when: "1 day ago", text: "It feels like sitting in a greenhouse. Very peaceful." },
      { name: "Bea K.", stars: 5, when: "1 week ago", text: "Quiet, bright, and the rose cardamom latte is so good." },
      { name: "Marcus L.", stars: 4, when: "2 weeks ago", text: "A little far east, but worth the walk." },
    ],
    features: ["wifi", "outlets", "quiet", "food"],
    rewards: [
      { id: "canopy-0", title: "Half-price pastry", detail: "Any pastry · With drink purchase", points: 90 },
      { id: "canopy-1", title: "Free oat milk swap", detail: "For a week of visits", points: 150 },
      { id: "canopy-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "little-delancey",
    name: "Little Delancey Bakery",
    short: "Little Delancey",
    code: "LDLN",
    address: "140 Delancey St",
    neighborhood: "Lower East Side",
    photo: "cafes/little-delancey.jpg",
    walkMin: 1,
    miles: 0.1,
    open: 7,
    close: 18,
    amenities: ["Bakery", "Window seats"],
    ...gridToLatLng(1.5, 3),
    typical: week({ 7: 0.39, 8: 0.63, 9: 0.63, 10: 0.39, 11: 0.39, 12: 0.39, 13: 0.39, 14: 0.18, 15: 0.18, 16: 0.39, 17: 0.18 }, [1.2, 0.95, 0.95, 1, 1, 1.05, 1.25]),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 11 },
    menu: [
      { name: "Almond croissant", kind: "food", price: "$5.25", note: "Most ordered" },
      { name: "Drip coffee", kind: "drink", price: "$3.50", note: "Bottomless refills" },
      { name: "Sourdough toast", kind: "food", price: "$7.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Sofia R.", stars: 5, when: "4 days ago", text: "The almond croissant alone is worth it." },
      { name: "Jack P.", stars: 4, when: "1 week ago", text: "Cute and busy in the morning, calmer by afternoon." },
      { name: "Eli M.", stars: 4, when: "1 month ago", text: "Bottomless drip and window seats. Simple and good." },
    ],
    features: ["window", "pastries", "food"],
    rewards: [
      { id: "little-delancey-0", title: "Free day-old loaf", detail: "After 4 PM", points: 70 },
      { id: "little-delancey-1", title: "Croissant on the house", detail: "Any croissant", points: 180 },
      { id: "little-delancey-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "halftone",
    name: "Halftone Coffee Bar",
    short: "Halftone",
    code: "HLFT",
    address: "88 Allen St",
    neighborhood: "Lower East Side",
    photo: "cafes/halftone.jpg",
    walkMin: 6,
    miles: 0.3,
    open: 7,
    close: 20,
    amenities: ["Wi-Fi", "Outlets", "Laptop bar"],
    ...gridToLatLng(-2, 2.4),
    typical: week({ 7: 0.18, 8: 0.39, 9: 0.39, 10: 0.39, 11: 0.39, 12: 0.63, 13: 0.39, 14: 0.39, 15: 0.39, 16: 0.18, 17: 0.18, 18: 0.18, 19: 0.18 }, [0.8, 1.05, 1.05, 1, 1, 0.95, 0.85]),
    seed: { crowd: "moderate", seating: "some", noise: "quiet", minutesAgo: 25 },
    menu: [
      { name: "Cortado", kind: "drink", price: "$4.75", note: "Most ordered" },
      { name: "Breakfast sandwich", kind: "food", price: "$9.50", note: "All day" },
      { name: "Nitro cold brew", kind: "drink", price: "$5.75", note: "Staff pick" },
    ],
    reviews: [
      { name: "Tara W.", stars: 5, when: "2 days ago", text: "Built for laptops: long bar, outlets everywhere, steady Wi-Fi." },
      { name: "Noah C.", stars: 4, when: "1 week ago", text: "Minimal and calm. Breakfast sandwich is solid." },
      { name: "Lily Z.", stars: 4, when: "3 weeks ago", text: "Busy around noon, otherwise easy to grab a stool." },
    ],
    features: ["wifi", "outlets", "laptop", "food"],
    rewards: [
      { id: "halftone-0", title: "Free refill", detail: "Drip or cold brew, same visit", points: 60 },
      { id: "halftone-1", title: "Pastry on the house", detail: "With any drink", points: 170 },
      { id: "halftone-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "grand-street-grind",
    name: "Grand Street Grind",
    short: "Grand St",
    code: "GRND",
    address: "375 Grand St",
    neighborhood: "Lower East Side",
    photo: "cafes/grand-street-grind.jpg",
    walkMin: 4,
    miles: 0.2,
    open: 6,
    close: 18,
    amenities: ["Grab-and-go", "Dog-friendly"],
    ...gridToLatLng(1.5, 5),
    typical: week({ 6: 0.39, 7: 0.63, 8: 0.8, 9: 0.63, 10: 0.39, 11: 0.39, 12: 0.63, 13: 0.39, 14: 0.39, 15: 0.18, 16: 0.18, 17: 0.18 }, [0.8, 1.1, 1.05, 1.05, 1.05, 1, 0.85]),
    seed: { crowd: "busy", seating: "none", noise: "loud", minutesAgo: 4 },
    menu: [
      { name: "Large iced latte", kind: "drink", price: "$5.75", note: "Most ordered" },
      { name: "Everything bagel", kind: "food", price: "$3.75", note: "Grab-and-go" },
      { name: "Mocha", kind: "drink", price: "$5.50", note: "Staff pick" },
    ],
    reviews: [
      { name: "Ryan F.", stars: 4, when: "3 days ago", text: "In and out in two minutes even with a line." },
      { name: "Emma B.", stars: 3, when: "1 week ago", text: "Great coffee, zero seating at rush hour." },
      { name: "Carlos M.", stars: 5, when: "2 weeks ago", text: "Dog-friendly and the bagels are fresh." },
    ],
    features: ["dog", "pastries"],
    rewards: [
      { id: "grand-street-grind-0", title: "Free extra shot", detail: "Add to any drink", points: 50 },
      { id: "grand-street-grind-1", title: "Bagel on the house", detail: "With any drink", points: 140 },
      { id: "grand-street-grind-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "suffolk-social",
    name: "Suffolk Social",
    short: "Suffolk",
    code: "SFLK",
    address: "70 Suffolk St",
    neighborhood: "Lower East Side",
    photo: "cafes/suffolk-social.jpg",
    walkMin: 4,
    miles: 0.2,
    open: 9,
    close: 22,
    amenities: ["Communal tables", "Good for groups"],
    ...gridToLatLng(3, 3.6),
    typical: week({ 9: 0.18, 10: 0.18, 11: 0.39, 12: 0.39, 13: 0.39, 14: 0.39, 15: 0.39, 16: 0.39, 17: 0.63, 18: 0.63, 19: 0.63, 20: 0.39, 21: 0.18 }, [1.15, 0.85, 0.9, 0.95, 1, 1.15, 1.2]),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 15 },
    menu: [
      { name: "Spiced apple cider", kind: "drink", price: "$5.00", note: "Seasonal" },
      { name: "Grilled cheese", kind: "food", price: "$10.00", note: "Most ordered" },
      { name: "Affogato", kind: "drink", price: "$6.50", note: "Staff pick" },
    ],
    reviews: [
      { name: "Jess T.", stars: 5, when: "2 days ago", text: "Perfect for group projects. Big tables and good snacks." },
      { name: "Ollie R.", stars: 4, when: "1 week ago", text: "Gets loud in the evening, but that's the vibe." },
      { name: "Fatima A.", stars: 5, when: "1 month ago", text: "Grilled cheese and cider on a cold day. Yes." },
    ],
    features: ["wifi", "groups", "food"],
    rewards: [
      { id: "suffolk-social-0", title: "Free cookie", detail: "With any drink", points: 70 },
      { id: "suffolk-social-1", title: "Shareable snack plate", detail: "For the table", points: 220 },
      { id: "suffolk-social-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "paper-lantern",
    name: "Paper Lantern Tea House",
    short: "Paper Lantern",
    code: "PPLT",
    address: "150 Eldridge St",
    neighborhood: "Lower East Side",
    photo: "cafes/paper-lantern.jpg",
    walkMin: 8,
    miles: 0.4,
    open: 10,
    close: 21,
    amenities: ["Tea bar", "Quiet zone"],
    ...gridToLatLng(-3, 1.5),
    typical: week({ 10: 0.18, 11: 0.18, 12: 0.39, 13: 0.39, 14: 0.18, 15: 0.18, 16: 0.39, 17: 0.39, 18: 0.39, 19: 0.18, 20: 0.18 }, [1.1, 0.85, 0.9, 0.9, 0.95, 1.1, 1.15]),
    seed: { crowd: "quiet", seating: "plenty", noise: "quiet", minutesAgo: 35 },
    menu: [
      { name: "Hojicha latte", kind: "drink", price: "$6.00", note: "Most ordered" },
      { name: "Mochi trio", kind: "food", price: "$6.50", note: "Pairs with tea" },
      { name: "Gyokuro pot", kind: "drink", price: "$8.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Hana Y.", stars: 5, when: "3 days ago", text: "Feels like a hidden tea room in Kyoto. So quiet." },
      { name: "Will D.", stars: 5, when: "2 weeks ago", text: "Great place to write. No one is ever loud here." },
      { name: "Chloe N.", stars: 4, when: "1 month ago", text: "The mochi trio with hojicha is perfect." },
    ],
    features: ["quiet", "tea", "pastries"],
    rewards: [
      { id: "paper-lantern-0", title: "Free mochi", detail: "With any pot of tea", points: 80 },
      { id: "paper-lantern-1", title: "Tea tasting for one", detail: "Three small pours", points: 200 },
      { id: "paper-lantern-2", title: "Pot of tea, on us", detail: "Any loose-leaf tea", points: 300 },
    ],
  },
  {
    id: "stanton-kitchen",
    name: "Stanton Kitchen & Coffee",
    short: "Stanton",
    code: "STNK",
    address: "136 Stanton St",
    neighborhood: "Lower East Side",
    photo: "cafes/stanton-kitchen.jpg",
    walkMin: 4,
    miles: 0.2,
    open: 8,
    close: 17,
    amenities: ["Brunch", "Booths"],
    ...gridToLatLng(1.5, 1),
    typical: week({ 8: 0.18, 9: 0.39, 10: 0.63, 11: 0.63, 12: 0.63, 13: 0.63, 14: 0.39, 15: 0.18, 16: 0.18 }, [1.25, 0.85, 0.85, 0.9, 0.95, 1.05, 1.3]),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 20 },
    menu: [
      { name: "Ricotta pancakes", kind: "food", price: "$15.00", note: "Most ordered" },
      { name: "Flat white", kind: "drink", price: "$5.00", note: "Staff pick" },
      { name: "Avocado toast", kind: "food", price: "$13.00", note: "Good for lunch" },
    ],
    reviews: [
      { name: "Ava G.", stars: 4, when: "1 day ago", text: "Brunch is packed on weekends. Weekday mornings are calmer." },
      { name: "Leo T.", stars: 5, when: "1 week ago", text: "Ricotta pancakes are the best on the LES." },
      { name: "Mina K.", stars: 4, when: "3 weeks ago", text: "Booths are comfy, but they close early." },
    ],
    features: ["wifi", "groups", "food"],
    rewards: [
      { id: "stanton-kitchen-0", title: "Free drip with brunch", detail: "Any brunch plate", points: 90 },
      { id: "stanton-kitchen-1", title: "Side of bacon, free", detail: "With any plate", points: 160 },
      { id: "stanton-kitchen-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "hester-house",
    name: "Hester House Coffee",
    short: "Hester House",
    code: "HSTR",
    address: "63 Hester St",
    neighborhood: "Lower East Side",
    photo: "cafes/hester-house.jpg",
    walkMin: 6,
    miles: 0.3,
    open: 7,
    close: 18,
    amenities: ["Window bench", "Wi-Fi"],
    ...gridToLatLng(-0.5, 6),
    typical: week({ 7: 0.18, 8: 0.39, 9: 0.39, 10: 0.18, 11: 0.18, 12: 0.39, 13: 0.39, 14: 0.18, 15: 0.18, 16: 0.18, 17: 0.18 }, [1, 0.95, 0.95, 1, 1, 1.05, 1.05]),
    seed: { crowd: "quiet", seating: "plenty", noise: "quiet", minutesAgo: 28 },
    menu: [
      { name: "Vietnamese iced coffee", kind: "drink", price: "$5.50", note: "Most ordered" },
      { name: "Egg tart", kind: "food", price: "$3.25", note: "Baked in-house" },
      { name: "Black sesame latte", kind: "drink", price: "$6.00", note: "Staff pick" },
    ],
    reviews: [
      { name: "Daniel W.", stars: 5, when: "4 days ago", text: "The window bench on a rainy day is unbeatable." },
      { name: "Iris P.", stars: 5, when: "2 weeks ago", text: "Vietnamese iced coffee and an egg tart. Perfect combo." },
      { name: "Kai L.", stars: 4, when: "1 month ago", text: "Small, but rarely crowded." },
    ],
    features: ["wifi", "window", "quiet", "pastries"],
    rewards: [
      { id: "hester-house-0", title: "Egg tart on the house", detail: "With any drink", points: 80 },
      { id: "hester-house-1", title: "Free size upgrade", detail: "Any drink", points: 150 },
      { id: "hester-house-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
  {
    id: "night-owl",
    name: "Night Owl Espresso",
    short: "Night Owl",
    code: "NOWL",
    address: "165 Essex St",
    neighborhood: "Lower East Side",
    photo: "cafes/night-owl.jpg",
    walkMin: 5,
    miles: 0.2,
    open: 12,
    close: 24,
    amenities: ["Open late", "Wi-Fi", "Outlets"],
    ...gridToLatLng(1, 0.5),
    typical: week({ 12: 0.18, 13: 0.18, 14: 0.18, 15: 0.39, 16: 0.39, 17: 0.39, 18: 0.39, 19: 0.63, 20: 0.63, 21: 0.63, 22: 0.39, 23: 0.18 }, [1, 0.9, 0.9, 0.95, 1, 1.2, 1.2]),
    seed: { crowd: "moderate", seating: "some", noise: "conversational", minutesAgo: 9 },
    menu: [
      { name: "Espresso martini (alcohol-free)", kind: "drink", price: "$8.00", note: "Most ordered" },
      { name: "Toasted focaccia", kind: "food", price: "$7.50", note: "Late-night bite" },
      { name: "Decaf cortado", kind: "drink", price: "$4.75", note: "Staff pick" },
    ],
    reviews: [
      { name: "Sara B.", stars: 5, when: "2 days ago", text: "Finally a café open until midnight. Lifesaver during finals." },
      { name: "Max H.", stars: 4, when: "1 week ago", text: "Gets busy around 8 PM, but there's always a bar stool." },
      { name: "Yara D.", stars: 5, when: "3 weeks ago", text: "Moody lighting, good decaf, outlets at the bar." },
    ],
    features: ["wifi", "outlets", "laptop", "food"],
    rewards: [
      { id: "night-owl-0", title: "Free decaf after 9 PM", detail: "Any decaf drink", points: 70 },
      { id: "night-owl-1", title: "Late-night snack", detail: "Any food item", points: 190 },
      { id: "night-owl-2", title: "Your coffee, on us", detail: "One regular coffee of your choice", points: 300 },
    ],
  },
];

/** Neighbourhood centre (Delancey & Essex) — used for walk times when location is off or far away. */
export const LES_CENTER = gridToLatLng(1, 3);
AREAS[0].lat = LES_CENTER.lat;
AREAS[0].lng = LES_CENTER.lng;
// other neighbourhoods: drawn grids + real café names with sample crowd data (see areas.ts)
for (const g of GRIDS) {
  const a = AREAS.find((x) => x.id === g.id);
  if (a) Object.assign(a, { lat: g.lat, lng: g.lng });
}
CAFES.push(...AREA_CAFES);

export const CROWD_META: Record<Crowd, { label: string; long: string; text: string; dot: string; soft: string }> = {
  quiet: { label: "Quiet", long: "Not busy", text: "#496952", dot: "#496952", soft: "#e8eee5" },
  moderate: { label: "Moderate", long: "Moderately busy", text: "#936d32", dot: "#b07d2c", soft: "#f3ecdc" },
  busy: { label: "Very Busy", long: "Very busy", text: "#b23b2a", dot: "#c0442f", soft: "#f8e3dd" },
};

export const SEATING_LABEL: Record<Seating, string> = {
  plenty: "Plenty of seats",
  some: "Some seats",
  none: "No seats",
};

export const NOISE_LABEL: Record<Noise, string> = {
  quiet: "Quiet",
  conversational: "Conversational",
  loud: "Loud",
};

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function levelToCrowd(v: number): Crowd {
  if (v >= 0.5) return "busy";
  if (v >= 0.28) return "moderate";
  return "quiet";
}

export function hourLabel(h: number, withSuffix = false) {
  const hh = ((h % 24) + 24) % 24;
  const n = hh % 12 === 0 ? 12 : hh % 12;
  return withSuffix ? `${n} ${hh < 12 ? "AM" : "PM"}` : String(n);
}

export function isOpen(c: Cafe, d = new Date()) {
  if (c.live && !c.hoursKnown) return true;
  const h = d.getHours() + d.getMinutes() / 60;
  return h >= c.open && h < c.close;
}

export function hoursLine(c: Cafe, d = new Date()) {
  if (c.live && !c.hoursKnown) return "Hours not listed";
  if (isOpen(c, d)) return `Open until ${hourLabel(c.close, true)}`;
  const h = d.getHours();
  return h < c.open ? `Opens at ${hourLabel(c.open, true)}` : `Closed · Opens ${hourLabel(c.open, true)}`;
}

export const NOTE_TAGS = ["Good Wi-Fi", "Outlets", "Laptop-friendly", "Great coffee", "Cozy", "Good for groups", "Natural light", "Clean restrooms"];

/** metres between two points */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function googleMapsUrl(c: Cafe) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${c.address}, ${c.neighborhood === "Williamsburg" ? "Brooklyn" : "New York"}, NY`)}`;
}
