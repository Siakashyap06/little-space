import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { CAFES, LES_CENTER, distanceM, type FeatureId, type Cafe, type Crowd, type Noise, type Seating, levelToCrowd, isOpen } from "./data";

export type Report = { crowd: Crowd; seating: Seating; noise?: Noise; tags?: string[]; at: number; mine?: boolean };
export type SavedList = { id: string; name: string; cafeIds: string[] };
export type LatLng = { lat: number; lng: number };
export type Filters = { crowd: Crowd[]; maxWalk: number | null; seatsNow: boolean; openLate: boolean; affordable: boolean; features: FeatureId[] };
export const NO_FILTERS: Filters = { crowd: [], maxWalk: null, seatsNow: false, openLate: false, affordable: false, features: [] };
export function filterCount(f: Filters) {
  return f.crowd.length + (f.maxWalk ? 1 : 0) + (f.seatsNow ? 1 : 0) + (f.openLate ? 1 : 0) + (f.affordable ? 1 : 0) + f.features.length;
}
export type Redemption = { id: string; cafeId: string; rewardId: string; code: string; at: number; before: number };

type State = {
  points: number;
  reports: Record<string, Report[]>;
  redemptions: Redemption[];
  selectedCafeId: string;
  lists: SavedList[];
  profile: { name: string; notify: boolean };
  filters: Filters;
  area: string;
  liveCafes: Cafe[];
  location: LatLng | null;
};

const KEY = "little-space:v1";
const DEFAULT_LISTS: SavedList[] = [{ id: "saved", name: "Saved", cafeIds: [] }];
const fresh = (): State => ({ points: 120, reports: seedReports(), redemptions: [], selectedCafeId: "acro", lists: DEFAULT_LISTS, location: null, profile: { name: "Sia", notify: true }, filters: NO_FILTERS, area: "les", liveCafes: [] });
const START_POINTS = 120;

function seedReports(): Record<string, Report[]> {
  const now = Date.now();
  return Object.fromEntries(
    CAFES.map((c) => [
      c.id,
      [{ crowd: c.seed.crowd, seating: c.seed.seating, noise: c.seed.noise, at: now - c.seed.minutesAgo * 60_000 }],
    ]),
  );
}

function initial(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      // Refresh community seed reports if the saved ones are stale (> 3 h old) so the map stays live.
      const now = Date.now();
      const reports = { ...s.reports };
      for (const c of CAFES) {
        const list = reports[c.id] ?? [];
        const latest = list[list.length - 1];
        if (!latest || now - latest.at > 3 * 3600_000) {
          reports[c.id] = [...list.filter((r) => r.mine), { crowd: c.seed.crowd, seating: c.seed.seating, noise: c.seed.noise, at: now - c.seed.minutesAgo * 60_000 }];
        }
      }
      return { ...s, reports, lists: s.lists?.length ? s.lists : DEFAULT_LISTS, location: s.location ?? null, profile: s.profile ?? { name: "Sia", notify: true }, filters: { ...NO_FILTERS, ...s.filters, crowd: [], maxWalk: null }, area: s.area ?? "les", liveCafes: [] };
    }
  } catch {
    /* storage unavailable */
  }
  return fresh();
}

type Action =
  | { type: "select"; cafeId: string }
  | { type: "report"; cafeId: string; report: Omit<Report, "at" | "mine"> }
  | { type: "redeem"; redemption: Redemption; cost: number }
  | { type: "reset" }
  | { type: "profile"; profile: Partial<State["profile"]> }
  | { type: "filters"; filters: Filters }
  | { type: "area"; area: string }
  | { type: "live-cafes"; cafes: Cafe[] }
  | { type: "location"; loc: LatLng | null }
  | { type: "list-create"; id: string; name: string; cafeId?: string }
  | { type: "list-rename"; id: string; name: string }
  | { type: "list-delete"; id: string }
  | { type: "list-toggle"; id: string; cafeId: string };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "select":
      return { ...s, selectedCafeId: a.cafeId };
    case "report": {
      const list = s.reports[a.cafeId] ?? [];
      return {
        ...s,
        points: s.points + 10,
        reports: { ...s.reports, [a.cafeId]: [...list, { ...a.report, at: Date.now(), mine: true }] },
      };
    }
    case "redeem":
      return { ...s, points: s.points - a.cost, redemptions: [...s.redemptions, a.redemption] };
    case "reset":
      return fresh();
    case "filters":
      return { ...s, filters: a.filters };
    case "area":
      return { ...s, area: a.area };
    case "live-cafes": {
      const byId = new Map(s.liveCafes.map((c) => [c.id, c]));
      for (const c of a.cafes) byId.set(c.id, c);
      return { ...s, liveCafes: [...byId.values()].slice(-300) };
    }
    case "profile":
      return { ...s, profile: { ...s.profile, ...a.profile } };
    case "location":
      return { ...s, location: a.loc };
    case "list-create":
      return { ...s, lists: [...s.lists, { id: a.id, name: a.name, cafeIds: a.cafeId ? [a.cafeId] : [] }] };
    case "list-rename":
      return { ...s, lists: s.lists.map((l) => (l.id === a.id ? { ...l, name: a.name } : l)) };
    case "list-delete":
      return { ...s, lists: s.lists.filter((l) => l.id !== a.id || l.id === "saved") };
    case "list-toggle":
      return {
        ...s,
        lists: s.lists.map((l) =>
          l.id !== a.id ? l : { ...l, cafeIds: l.cafeIds.includes(a.cafeId) ? l.cafeIds.filter((x) => x !== a.cafeId) : [...l.cafeIds, a.cafeId] },
        ),
      };
  }
}

type Ctx = {
  state: State;
  select: (id: string) => void;
  submitReport: (cafeId: string, r: Omit<Report, "at" | "mine">) => void;
  redeem: (cafeId: string, rewardId: string) => Redemption | null;
  reset: () => void;
  setProfile: (p: Partial<State["profile"]>) => void;
  setFilters: (f: Filters) => void;
  setArea: (id: string) => void;
  addLiveCafes: (cs: Cafe[]) => void;
  setLocation: (l: LatLng | null) => void;
  createList: (name: string, cafeId?: string) => string;
  renameList: (id: string, name: string) => void;
  deleteList: (id: string) => void;
  toggleInList: (id: string, cafeId: string) => void;
};

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  for (const c of state.liveCafes) EXTRA.set(c.id, c);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const select = useCallback((cafeId: string) => dispatch({ type: "select", cafeId }), []);
  const submitReport = useCallback(
    (cafeId: string, report: Omit<Report, "at" | "mine">) => dispatch({ type: "report", cafeId, report }),
    [],
  );
  const redeem = useCallback(
    (cafeId: string, rewardId: string) => {
      const cafe = CAFES.find((c) => c.id === cafeId);
      const reward = cafe?.rewards.find((r) => r.id === rewardId);
      if (!cafe || !reward || state.points < reward.points) return null;
      const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
      const code =
        cafe.code + "–" + Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
      const redemption: Redemption = {
        id: `${rewardId}-${Date.now()}`,
        cafeId,
        rewardId,
        code,
        at: Date.now(),
        before: state.points,
      };
      dispatch({ type: "redeem", redemption, cost: reward.points });
      return redemption;
    },
    [state.points],
  );
  const reset = useCallback(() => dispatch({ type: "reset" }), []);
  const addLiveCafes = useCallback((cafes: Cafe[]) => dispatch({ type: "live-cafes", cafes }), []);
  const setArea = useCallback((area: string) => dispatch({ type: "area", area }), []);
  const setFilters = useCallback((filters: Filters) => dispatch({ type: "filters", filters }), []);
  const setProfile = useCallback((profile: Partial<State["profile"]>) => dispatch({ type: "profile", profile }), []);
  const setLocation = useCallback((loc: LatLng | null) => dispatch({ type: "location", loc }), []);
  const createList = useCallback((name: string, cafeId?: string) => {
    const id = `list-${Date.now().toString(36)}`;
    dispatch({ type: "list-create", id, name, cafeId });
    return id;
  }, []);
  const renameList = useCallback((id: string, name: string) => dispatch({ type: "list-rename", id, name }), []);
  const deleteList = useCallback((id: string) => dispatch({ type: "list-delete", id }), []);
  const toggleInList = useCallback((id: string, cafeId: string) => dispatch({ type: "list-toggle", id, cafeId }), []);

  const value = useMemo(
    () => ({ state, select, submitReport, redeem, reset, setProfile, setFilters, setArea, addLiveCafes, setLocation, createList, renameList, deleteList, toggleInList }),
    [state, select, submitReport, redeem, reset, setProfile, setFilters, setArea, addLiveCafes, setLocation, createList, renameList, deleteList, toggleInList],
  );
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore outside provider");
  return ctx;
}

/** Real cafés loaded at runtime (OpenStreetMap), keyed by id. */
const EXTRA = new Map<string, Cafe>();
export function getCafe(id: string): Cafe {
  return CAFES.find((c) => c.id === id) ?? EXTRA.get(id) ?? CAFES[0];
}
export function allCafes(): Cafe[] {
  return CAFES;
}

export type LiveStatus = {
  /** false for real cafés nobody has reported on yet */
  known: boolean;
  crowd: Crowd;
  seating: Seating;
  noise?: Noise;
  updatedLabel: string;
  fromReport: boolean;
  open: boolean;
};

const FRESH_MS = 90 * 60_000;

export function minutesAgoLabel(at: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "Updated just now";
  if (m < 60) return `Updated ${m} min ago`;
  const h = Math.round(m / 60);
  return `Updated ${h} hr ago`;
}

/** Combine the freshest community report with typical patterns for right now. */
export function liveStatus(cafe: Cafe, reports: Report[] | undefined, now = new Date()): LiveStatus {
  const open = isOpen(cafe, now);
  if (!open) {
    return { crowd: "quiet", seating: "plenty", updatedLabel: "Closed now", fromReport: false, open, known: !cafe.live };
  }
  const latest = reports?.[reports.length - 1];
  if (latest && now.getTime() - latest.at < FRESH_MS) {
    return { crowd: latest.crowd, seating: latest.seating, noise: latest.noise, updatedLabel: minutesAgoLabel(latest.at, now.getTime()), fromReport: true, open, known: true };
  }
  if (cafe.live) return { crowd: "quiet", seating: "some", updatedLabel: "No updates yet", fromReport: false, open, known: false };
  const v = cafe.typical[now.getDay()][now.getHours()];
  const crowd = levelToCrowd(v);
  const seating: Seating = crowd === "busy" ? "none" : crowd === "moderate" ? "some" : "plenty";
  return { crowd, seating, updatedLabel: open ? "Based on typical patterns" : "Closed now", fromReport: false, open, known: true };
}

/** Walk time + distance: from the viewer's location when they're nearby, otherwise from the neighbourhood centre. */
export function walkTo(c: Cafe, loc: LatLng | null) {
  const origin = loc && distanceM(loc, c) < 3000 ? loc : null;
  if (!origin) return { min: c.walkMin, miles: c.miles };
  const m = distanceM(origin, c) * 1.25; // street-grid detour
  return { min: Math.max(1, Math.round(m / 80)), miles: Math.max(0.1, Math.round((m / 1609) * 10) / 10) };
}

export function savedIn(lists: SavedList[], cafeId: string) {
  return lists.some((l) => l.cafeIds.includes(cafeId));
}

/** Does a café pass the user's filters right now? */
export function matchesFilters(c: Cafe, f: Filters, s: LiveStatus, loc: LatLng | null, points: number) {
  if (f.crowd.length && !f.crowd.includes(s.crowd)) return false;
  if (f.maxWalk && walkTo(c, loc).min > f.maxWalk) return false;
  if (f.seatsNow && (!s.known || s.seating === "none")) return false;
  if (f.openLate && c.close < 22) return false;
  if (f.affordable && !c.rewards.some((r) => r.points <= points)) return false;
  return f.features.every((x) => c.features.includes(x));
}
