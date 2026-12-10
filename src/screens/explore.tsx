import * as React from "react";
import { Check, ChevronDown, ChevronRight, LocateFixed, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { createPortal } from "react-dom";
import { PointsPill } from "@/components/layout";
import { CafeMap, RecenterButton, type MapHandle } from "@/components/cafe-map";
import { StatusDot, statusMeta } from "@/components/status-icon";
import { CafePhoto } from "@/components/cafe-bits";
import { AREAS, CROWD_META, LES_CENTER, distanceM, SEATING_LABEL, hoursLine, type Cafe } from "@/lib/data";
import { allCafes, filterCount, getCafe, liveStatus, matchesFilters, useStore, walkTo } from "@/lib/store";
import { FilterSheet } from "@/components/filter-sheet";
import { cn, haptic } from "@/lib/utils";
import { useNav } from "@/lib/nav";

export function useLocate() {
  const { setLocation } = useStore();
  const [denied, setDenied] = React.useState(false);
  const locate = React.useCallback(
    (onDone?: () => void) => {
      if (!navigator.geolocation) return onDone?.();
      navigator.geolocation.getCurrentPosition(
        (p) => {
          setLocation({ lat: p.coords.latitude, lng: p.coords.longitude });
          setDenied(false);
          onDone?.();
        },
        () => {
          setDenied(true);
          onDone?.();
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
      );
    },
    [setLocation],
  );
  // refresh silently when permission was already granted earlier
  React.useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((r) => r.state === "granted" && locate())
      .catch(() => {});
  }, [locate]);
  return { locate, denied };
}

export function ExploreScreen() {
  const { state, select, setArea } = useStore();
  const nav = useNav();
  const map = React.useRef<MapHandle>(null);
  const { locate } = useLocate();
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [filtering, setFiltering] = React.useState(false);
  const [pickingArea, setPickingArea] = React.useState(false);
  const area = AREAS.find((a) => a.id === state.area);
  const pickedName = state.area === "here" ? "Near you" : area?.name ?? "Lower East Side";
  const areaCenter = state.area === "here" && state.location ? state.location : area ?? AREAS[0];
  const { addLiveCafes } = useStore();
  const [loadState, setLoadState] = React.useState<"idle" | "loading" | "error">("idle");
  const cafes = React.useMemo(() => allCafes(), [state.liveCafes]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mapCenter, setMapCenter] = React.useState<{ lat: number; lng: number } | null>(null);
  // header follows the map when it's dragged to another neighbourhood
  const areaName = React.useMemo(() => {
    if (!mapCenter || distanceM(mapCenter, areaCenter) < 1000) return pickedName;
    const near = [...AREAS].sort((a, b) => distanceM(a, mapCenter) - distanceM(b, mapCenter))[0];
    return distanceM(near, mapCenter) < 1200 ? near.name : "This area";
  }, [mapCenter, areaCenter, pickedName]);
  const nearbyCount = cafes.filter((c) => distanceM(mapCenter ?? areaCenter, c) < 900).length;

  const lastLoaded = React.useRef<{ lat: number; lng: number } | null>(null);

  /** Frame the cafés around a neighbourhood (all café data ships with the app, so nothing to download). */
  const loadArea = React.useCallback(
    (center: { lat: number; lng: number }, _name: string, frame = true) => {
      if (!frame) return;
      const near = allCafes()
        .filter((c) => distanceM(center, c) < 700)
        .sort((a, b) => distanceM(center, a) - distanceM(center, b));
      if (!near.length) return;
      select(near[0].id); // show a café from the new neighbourhood in the card
      window.setTimeout(() => map.current?.fit(near), 450);
    },
    [select],
  );

  const onMapMoved = React.useCallback((c: { lat: number; lng: number }) => setMapCenter(c), []);
  const nFilters = filterCount(state.filters);
  const [showCard, setShowCard] = React.useState(true);
  const loc = state.location;

  const statusOf = React.useCallback((c: Cafe) => liveStatus(c, state.reports[c.id]), [state.reports]);

  const onMap = React.useMemo(
    () => cafes.filter((c) => matchesFilters(c, state.filters, liveStatus(c, state.reports[c.id]), loc, state.points)),
    [cafes, state.filters, state.reports, state.points, loc],
  );

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = cafes.filter((c) => !c.live || distanceM(areaCenter, c) < 1500 || q);
    const matched = q ? pool.filter((c) => [c.name, c.address, c.neighborhood, ...c.amenities].join(" ").toLowerCase().includes(q)) : pool;
    return [...matched].sort((a, b) => distanceM(areaCenter, a) - distanceM(areaCenter, b)).slice(0, 30);
  }, [query, cafes, areaCenter]);

  // open on the chosen area
  React.useEffect(() => {
    if (state.area !== "les") {
      window.setTimeout(() => map.current?.goTo(areaCenter.lat, areaCenter.lng), 80);
      loadArea(areaCenter, areaName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // after filters change, frame the cafés that match
  const firstRun = React.useRef(true);
  React.useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    window.setTimeout(() => map.current?.fit(onMap.filter((c) => statusOf(c).open)), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.filters]);

  const selected = getCafe(state.selectedCafeId);
  const live = statusOf(selected);
  const selOnMap = live.open && onMap.some((c) => c.id === selected.id) && distanceM(mapCenter ?? areaCenter, selected) < 1200;
  const walk = walkTo(selected, loc);

  const choose = (c: Cafe) => {
    select(c.id);
    setSearching(false);
    setQuery("");
    (document.activeElement as HTMLElement | null)?.blur();
    if (!statusOf(c).open) {
      nav.push({ name: "details", cafeId: c.id });
      return;
    }
    setShowCard(true);
    map.current?.focus(c);
  };

  return (
    <div className="relative flex h-full flex-col">
      <div style={{ height: "var(--safe-top)" }} className="shrink-0" />

      {/* Compact header: location · points / heading + search / filter + legend */}
      <div className="relative z-[600] flex shrink-0 flex-col gap-[10px] px-5 pb-[10px] pt-1">
        <div className="flex h-10 items-center justify-between">
          <button
            type="button"
            onClick={() => {
              haptic();
              setPickingArea(true);
            }}
            className="-ml-1 flex h-10 items-center gap-[6px] rounded-full px-1 text-[15px] font-semibold text-ink active:opacity-60"
            aria-label={`Area: ${areaName}. Change area`}
          >
            <MapPin className="size-[18px] text-brand" strokeWidth={2.2} />
            {areaName}
            <ChevronDown className="size-4 text-muted" />
          </button>
          <PointsPill />
        </div>
        <h2 className="text-[24px] font-semibold leading-[1.1] tracking-[-0.6px] text-ink">Find a seat.</h2>
        <div className="relative">
          <label className="flex h-11 items-center gap-[10px] rounded-[14px] border border-line bg-white px-[14px] focus-within:border-brand">
            <Search className="size-[18px] shrink-0 text-muted" strokeWidth={2} />
            <input
              id="cafe-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearching(true)}
              onBlur={() => window.setTimeout(() => setSearching(false), 150)}
              placeholder="Search cafés or an area"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-[16px] leading-[1.4] text-ink outline-none placeholder:text-[13px] placeholder:text-muted"
              aria-label="Search cafés or an area"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="-mr-2 flex size-8 items-center justify-center text-muted">
                <X className="size-4" />
              </button>
            )}
          </label>
          {searching && (
            <div className="absolute inset-x-0 top-[50px] z-40 max-h-[340px] overflow-y-auto rounded-[16px] border border-line bg-white py-1 shadow-card animate-fade-in">
              {results.length === 0 && <p className="px-4 py-4 text-[13px] text-muted">No cafés match “{query}”.</p>}
              {results.map((c) => {
                const s = statusOf(c);
                const m = statusMeta(s);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(c)}
                    className="flex w-full items-center gap-3 px-3 py-[10px] text-left active:bg-canvas"
                  >
                    <CafePhoto cafe={c} className="size-11 rounded-[12px]" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[15px] font-semibold text-ink">{c.name}</span>
                      <span className="truncate text-[12px] text-muted">
                        {c.address} · {walkTo(c, loc).min} min walk
                      </span>
                    </span>
                    <span className="flex items-center gap-[5px] text-[11px] font-semibold" style={{ color: m.text }}>
                      <StatusDot crowd={s.crowd} closed={!s.open} unknown={!s.known} size={16} />
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              haptic();
              setFiltering(true);
            }}
            className={cn(
              "flex h-[30px] items-center gap-[6px] rounded-full border px-3 text-[12px] transition-colors",
              nFilters ? "border-brand bg-brand-soft font-semibold text-brand" : "border-line bg-white text-ink",
            )}
          >
            <SlidersHorizontal className="size-[14px]" />
            Filters
            {nFilters > 0 && <span className="flex size-[18px] items-center justify-center rounded-full bg-brand text-[10px] text-white">{nFilters}</span>}
          </button>
          <div className="flex items-center gap-3" aria-label="Legend">
            {(["quiet", "moderate", "busy"] as const).map((k) => (
              <span key={k} className="flex items-center gap-[5px] text-[11px] font-medium" style={{ color: CROWD_META[k].text }}>
                <StatusDot crowd={k} size={16} />
                {CROWD_META[k].label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Map is the main surface */}
      <CafeMap
        ref={map}
        className="min-h-0 flex-1"
        cafes={onMap}
        statusOf={statusOf}
        selectedId={showCard && selOnMap ? selected.id : undefined}
        onSelect={choose}
        onBackgroundTap={() => setShowCard(false)}
        location={loc}
        onMoveEnd={onMapMoved}
        bottomInset={showCard ? 120 : 0}
      >
        {onMap.every((c) => !statusOf(c).open) && (
          <div className="absolute inset-x-5 top-4 z-[500] rounded-[16px] border border-line bg-white p-4 text-center text-[13px] text-muted shadow-card">
            {nFilters ? "No open cafés match your filters." : "Every café nearby is closed right now."}
          </div>
        )}
        {loadState !== "idle" && (
          <div className="absolute inset-x-5 top-4 z-[500] flex items-center gap-3 rounded-[16px] border border-line bg-white p-3 shadow-card animate-rise" role="status">
            <p className="flex-1 text-[13px] text-ink">{loadState === "loading"
                ? `Finding cafés in ${areaName}…`
                : import.meta.env.VITE_EMBED === "1"
                  ? `Live cafés in ${areaName} load in the full app, not this preview.`
                  : `Couldn’t load cafés in ${areaName}.`}</p>
            {loadState === "error" && import.meta.env.VITE_EMBED !== "1" && (
              <button type="button" onClick={() => loadArea(areaCenter, areaName)} className="h-9 shrink-0 rounded-full bg-brand px-3 text-[12px] font-semibold text-white">
                Try again
              </button>
            )}
          </div>
        )}
        {loadState === "idle" && nearbyCount === 0 && (
          <div className="absolute inset-x-5 top-4 z-[500] rounded-[16px] border border-line bg-white p-3 text-[13px] text-ink shadow-card animate-rise">
            No cafés found here yet.
          </div>
        )}
        <RecenterButton onClick={() => locate(() => map.current?.recenter())} className="right-5" style={{ bottom: showCard && selOnMap ? 132 : 20 }} />
        {showCard && selOnMap && (
          <button
            type="button"
            onClick={() => nav.push({ name: "details", cafeId: selected.id })}
            className="absolute inset-x-5 bottom-3 z-[500] flex items-center gap-3 rounded-[20px] border border-line bg-white p-3 text-left shadow-card transition-transform active:scale-[0.99] animate-rise"
            aria-label={`Open ${selected.name}`}
          >
            <CafePhoto cafe={selected} eager className="size-[72px]" />
            <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
              <span className="truncate text-[18px] font-semibold leading-tight text-ink">{selected.name}</span>
              <span className="flex items-center gap-[6px] text-[12px]">
                <StatusDot crowd={live.crowd} unknown={!live.known} size={18} />
                <span className="font-semibold" style={{ color: statusMeta(live).text }}>
                  {statusMeta(live).label}
                </span>
                {live.known && <span className="text-muted">· {live.updatedLabel.replace("Updated ", "")}</span>}
              </span>
              <span className="text-[11px] text-muted">
                {walk.min} min walk · {hoursLine(selected)}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" strokeWidth={2} />
          </button>
        )}
      </CafeMap>
      {filtering && <FilterSheet onClose={() => setFiltering(false)} />}
      {pickingArea && (
        <AreaSheet
          current={state.area}
          onClose={() => setPickingArea(false)}
          onPick={(id) => {
            setPickingArea(false);
            if (id === "here") {
              locate(() => {
                setArea("here");
                window.setTimeout(() => map.current?.recenter(), 50);
                navigator.geolocation?.getCurrentPosition((p) => loadArea({ lat: p.coords.latitude, lng: p.coords.longitude }, "Near you"));
              });
              return;
            }
            setArea(id);
            const a = AREAS.find((x) => x.id === id)!;
            map.current?.goTo(a.lat, a.lng);
            loadArea(a, a.name);
          }}
        />
      )}
    </div>
  );
}

function AreaSheet({ current, onPick, onClose }: { current: string; onPick: (id: string) => void; onClose: () => void }) {
  const host = document.querySelector(".shell") ?? document.body;
  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label="Choose an area">
      <div
        className="flex max-h-[80%] flex-col gap-3 rounded-t-[28px] bg-canvas px-5 pt-[10px] shadow-sheet animate-rise"
        style={{ paddingBottom: "max(16px, calc(var(--safe-bottom) + 8px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto h-1 w-9 rounded-[2px] bg-line" />
        <h3 className="text-center text-[17px] font-semibold text-ink">Choose an area</h3>
        <div className="no-scrollbar overflow-y-auto rounded-[16px] border border-line bg-white px-[14px] [&>*+*]:border-t [&>*+*]:border-line">
          {[{ id: "here", name: "Use my location" }, ...AREAS].map((a) => (
            <button key={a.id} type="button" onClick={() => onPick(a.id)} className="flex min-h-[50px] w-full items-center gap-3 text-left active:opacity-60">
              {a.id === "here" ? <LocateFixed className="size-[18px] text-brand" /> : <MapPin className="size-[18px] text-muted" />}
              <span className={cn("flex-1 text-[15px]", a.id === "here" ? "font-semibold text-brand" : "text-ink")}>{a.name}</span>
              {current === a.id && <Check className="size-5 text-brand" />}
            </button>
          ))}
        </div>
      </div>
    </div>,
    host,
  );
}
