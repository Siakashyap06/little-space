import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import { GRID_AVENUES, GRID_STREETS, LES_CENTER, gridToLatLng, type Cafe, type Crowd } from "@/lib/data";
import type { LatLng } from "@/lib/store";
import { StatusDot, statusMeta } from "@/components/status-icon";
import { cn, haptic } from "@/lib/utils";
import { GRIDS, areaLatLng } from "@/lib/areas";

/* Pannable/zoomable map, drawn by the app itself (simplified street grids for each neighbourhood)
   — no tile service, API key or network needed, tinted to the app palette in index.css. */

/** Drawn street grid — used when map tiles can't load (offline, or embedded previews). */
function addSchematic(m: L.Map) {
  const g = L.layerGroup();
  const road = { color: "#fafaf6", weight: 11, opacity: 1, interactive: false, lineCap: "butt" as const };
  const ll = (c: number, r: number) => {
    const p = gridToLatLng(c, r);
    return L.latLng(p.lat, p.lng);
  };
  GRID_STREETS.forEach((name, i) => {
    const r = i - 1;
    L.polyline([ll(-5.5, r), ll(4.5, r)], { ...road, weight: r === 0 || r === 3 ? 16 : 10 }).addTo(g);
    L.marker(ll(-1.5 + (i % 3) * 2, r), {
      interactive: false,
      icon: L.divIcon({ className: "street-label", html: `<span style="transform:rotate(29deg)">${name}</span>`, iconSize: [0, 0] }),
    }).addTo(g);
  });
  GRID_AVENUES.forEach((name, i) => {
    const c = i - 5;
    L.polyline([ll(c, -1.6), ll(c, 6.6)], { ...road, weight: c === -2 ? 13 : 9 }).addTo(g);
    L.marker(ll(c, 1.5 + (i % 3)), {
      interactive: false,
      icon: L.divIcon({ className: "street-label", html: `<span style="transform:rotate(-61deg)">${name}</span>`, iconSize: [0, 0] }),
    }).addTo(g);
  });
  // Sara D. Roosevelt Park between Chrystie & Forsyth
  L.polygon([ll(-4.9, -0.9), ll(-4.1, -0.9), ll(-4.1, 6.4), ll(-4.9, 6.4)], { color: "#d4dfc9", fillColor: "#d4dfc9", fillOpacity: 1, weight: 0, interactive: false }).addTo(g);

  // the other neighbourhoods, drawn the same way
  for (const a of GRIDS) {
    const at = (c: number, r: number) => {
      const p = areaLatLng(a, c, r);
      return L.latLng(p.lat, p.lng);
    };
    const lastC = a.avenues.length - 1, lastR = a.streets.length - 1;
    for (const [c0, r0, c1, r1] of a.parks ?? [])
      L.polygon([at(c0, r0), at(c1, r0), at(c1, r1), at(c0, r1)], { color: "#d4dfc9", fillColor: "#d4dfc9", fillOpacity: 1, weight: 0, interactive: false }).addTo(g);
    a.streets.forEach((name, r) => {
      L.polyline([at(-0.5, r), at(lastC + 0.5, r)], { ...road, weight: 10 }).addTo(g);
      L.marker(at(((r * 2) % Math.max(1, lastC)) + 0.5, r), {
        interactive: false,
        icon: L.divIcon({ className: "street-label", html: `<span style="transform:rotate(29deg)">${name}</span>`, iconSize: [0, 0] }),
      }).addTo(g);
    });
    a.avenues.forEach((name, c) => {
      L.polyline([at(c, -0.5), at(c, lastR + 0.5)], { ...road, weight: a.ave > 150 ? 14 : 9 }).addTo(g);
      L.marker(at(c, ((c * 3) % Math.max(1, lastR)) + 0.5), {
        interactive: false,
        icon: L.divIcon({ className: "street-label", html: `<span style="transform:rotate(-61deg)">${name}</span>`, iconSize: [0, 0] }),
      }).addTo(g);
    });
  }
  g.addTo(m);
  return g;
}

const EMBED = import.meta.env.VITE_EMBED === "1";

export type MapHandle = { recenter: () => void; focus: (c: Cafe) => void; fit: (cs: Cafe[]) => void; goTo: (lat: number, lng: number) => void };

type Props = {
  cafes: Cafe[];
  statusOf: (c: Cafe) => { crowd: Crowd; open: boolean; known: boolean };
  selectedId?: string;
  onSelect: (c: Cafe) => void;
  onBackgroundTap?: () => void;
  /** fires after the user pans or zooms, with the new centre */
  onMoveEnd?: (center: { lat: number; lng: number }) => void;
  location: LatLng | null;
  /** pixels at the bottom covered by an overlay (keeps focused pins above it) */
  bottomInset?: number;
  className?: string;
  children?: React.ReactNode;
};

function pinHtml(c: Cafe, st: { crowd: Crowd; open: boolean; known: boolean }, selected: boolean) {
  const m = statusMeta(st);
  return renderToStaticMarkup(
    <div
      className={cn("cafe-pin", selected && "is-selected", !st.known && "is-unknown")}
      style={{ ["--pin" as string]: m.dot, ["--pin-soft" as string]: m.soft }}
      role="button"
      aria-label={`${c.name}, ${m.label}`}
    >
      <StatusDot crowd={st.crowd} unknown={!st.known} size={18} />
      <span>{selected ? c.name : c.short}</span>
    </div>,
  );
}

export const CafeMap = React.forwardRef<MapHandle, Props>(function CafeMap(
  { cafes, statusOf, selectedId, onSelect, onBackgroundTap, onMoveEnd, location, bottomInset = 0, className, children },
  ref,
) {
  const el = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<L.Map | null>(null);
  const layer = React.useRef<L.LayerGroup | null>(null);
  const me = React.useRef<L.Marker | null>(null);
  const markers = React.useRef<L.Marker[]>([]);
  /** Shrinks pins to just their icon when their name label would overlap another pin. */
  const declutter = React.useRef(() => {
    const pins = markers.current
      .map((mk) => mk.getElement()?.querySelector<HTMLElement>(".cafe-pin"))
      .filter((p): p is HTMLElement => !!p);
    pins.forEach((p) => p.classList.remove("is-compact"));
    pins.sort((a, b) => Number(b.classList.contains("is-selected")) - Number(a.classList.contains("is-selected")));
    const placed: DOMRect[] = [];
    const pad = 3;
    for (const p of pins) {
      const r = p.getBoundingClientRect();
      const hit = placed.some((q) => r.left < q.right + pad && r.right > q.left - pad && r.top < q.bottom + pad && r.bottom > q.top - pad);
      if (hit && !p.classList.contains("is-selected")) p.classList.add("is-compact");
      placed.push(p.getBoundingClientRect());
    }
  });
  const handlers = React.useRef({ onSelect, onBackgroundTap, onMoveEnd });
  handlers.current = { onSelect, onBackgroundTap, onMoveEnd };

  React.useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, {
      center: [gridToLatLng(0.2, 2.3).lat, gridToLatLng(0.2, 2.3).lng],
      zoom: 17,
      zoomSnap: 0.5,
      minZoom: 13,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
      maxBounds: L.latLngBounds([40.68, -74.05], [40.80, -73.90]),
    });
    addSchematic(m);
    m.on("click", () => handlers.current.onBackgroundTap?.());
    const syncLabels = () => el.current?.classList.toggle("hide-street-labels", m.getZoom() < 15);
    m.on("zoomend", () => {
      syncLabels();
      declutter.current();
    });
    syncLabels();
    m.on("moveend", () => {
      const c = m.getCenter();
      handlers.current.onMoveEnd?.({ lat: c.lat, lng: c.lng });
    });
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => {
      m.invalidateSize();
      declutter.current();
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  // café pins
  React.useEffect(() => {
    const lg = layer.current;
    if (!lg) return;
    lg.clearLayers();
    markers.current = [];
    for (const c of cafes) {
      const s = statusOf(c);
      if (!s.open) continue; // closed cafés are hidden from the map
      const selected = c.id === selectedId;
      const mk = L.marker([c.lat, c.lng], {
        icon: L.divIcon({ className: "cafe-pin-wrap", html: pinHtml(c, s, selected), iconSize: null as unknown as L.PointExpression, iconAnchor: [13, 17] }),
        zIndexOffset: selected ? 1000 : 0,
        keyboard: true,
        title: c.name,
      });
      mk.on("click", () => {
        haptic();
        handlers.current.onSelect(c);
      });
      mk.addTo(lg);
      markers.current.push(mk);
    }
    requestAnimationFrame(() => declutter.current());
  }, [cafes, statusOf, selectedId]);

  // you-are-here
  React.useEffect(() => {
    const m = map.current;
    if (!m) return;
    me.current?.remove();
    me.current = null;
    if (location) {
      me.current = L.marker([location.lat, location.lng], {
        icon: L.divIcon({ className: "me-pin", html: '<span class="me-halo"></span><span class="me-dot"></span>', iconSize: [42, 42], iconAnchor: [21, 21] }),
        interactive: false,
        zIndexOffset: -100,
      }).addTo(m);
    }
  }, [location]);

  const panTo = React.useCallback(
    (lat: number, lng: number) => {
      const m = map.current;
      if (!m) return;
      const z = Math.max(m.getZoom(), 16.5);
      const p = m.project([lat, lng], z).add([0, bottomInset / 2]);
      m.flyTo(m.unproject(p, z), z, { duration: 0.45 });
    },
    [bottomInset],
  );

  React.useImperativeHandle(ref, () => ({
    recenter: () => {
      const t = location ?? LES_CENTER;
      panTo(t.lat, t.lng);
    },
    focus: (c) => panTo(c.lat, c.lng),
    goTo: (lat, lng) => map.current?.flyTo([lat, lng], 16, { duration: 0.7 }),
    fit: (cs) => {
      const m = map.current;
      if (!m || !cs.length) return;
      if (cs.length === 1) return panTo(cs[0].lat, cs[0].lng);
      m.flyToBounds(L.latLngBounds(cs.map((c) => [c.lat, c.lng] as [number, number])), {
        paddingTopLeft: [40, 40],
        paddingBottomRight: [80, 40 + bottomInset],
        maxZoom: 17,
        duration: 0.5,
      });
    },
  }));

  return (
    <div className={cn("relative overflow-hidden bg-map-bg", className)}>
      <div ref={el} className="absolute inset-0" />
      {children}
    </div>
  );
});

export function RecenterButton({ onClick, className, style }: { onClick: () => void; className?: string; style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      aria-label="Show my location"
      onClick={(e) => {
        e.stopPropagation();
        haptic();
        onClick();
      }}
      style={style}
      className={cn("absolute z-[500] flex size-11 items-center justify-center rounded-full border border-line bg-white text-ink shadow-marker active:scale-95", className)}
    >
      <LocateFixed className="size-[21px]" strokeWidth={1.75} />
    </button>
  );
}
