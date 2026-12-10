import * as React from "react";
import { createPortal } from "react-dom";
import { Armchair, Croissant, Dog, Laptop, Leaf, Moon, PlugZap, Sofa, Ticket, Users, UtensilsCrossed, Wifi, type LucideIcon } from "lucide-react";
import { NO_FILTERS, filterCount, useStore, type Filters } from "@/lib/store";
import type { FeatureId } from "@/lib/data";
import { cn, haptic } from "@/lib/utils";

type Item = { key: string; label: string; Icon: LucideIcon; on: (f: Filters) => boolean; flip: (f: Filters) => Filters };

const feat = (id: FeatureId, label: string, Icon: LucideIcon): Item => ({
  key: id,
  label,
  Icon,
  on: (f) => f.features.includes(id),
  flip: (f) => ({ ...f, features: f.features.includes(id) ? f.features.filter((x) => x !== id) : [...f.features, id] }),
});

/** Grouped by what people are trying to do, most common need first. */
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Work & study", items: [feat("wifi", "Wi-Fi", Wifi), feat("outlets", "Outlets", PlugZap), feat("laptop", "Laptop-friendly", Laptop)] },
  {
    title: "Seating",
    items: [
      { key: "seats", label: "Seats free now", Icon: Armchair, on: (f) => f.seatsNow, flip: (f) => ({ ...f, seatsNow: !f.seatsNow }) },
      feat("window", "Window seats", Sofa),
      feat("groups", "Good for groups", Users),
    ],
  },
  { title: "Food & drink", items: [feat("food", "Food", UtensilsCrossed), feat("pastries", "Pastries", Croissant), feat("tea", "Tea", Leaf)] },
  {
    title: "Also",
    items: [
      { key: "late", label: "Open late", Icon: Moon, on: (f) => f.openLate, flip: (f) => ({ ...f, openLate: !f.openLate }) },
      { key: "reward", label: "Reward ready", Icon: Ticket, on: (f) => f.affordable, flip: (f) => ({ ...f, affordable: !f.affordable }) },
      feat("dog", "Dog-friendly", Dog),
    ],
  },
];

/** One scrolling sheet; every tap applies to the map straight away. */
export function FilterSheet({ onClose }: { onClose: () => void }) {
  const { state, setFilters } = useStore();
  const f = state.filters;
  const host = document.querySelector(".shell") ?? document.body;

  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label="Filters">
      <div
        className="flex max-h-[85%] flex-col rounded-t-[28px] bg-canvas shadow-sheet animate-rise"
        style={{ paddingBottom: "max(16px, calc(var(--safe-bottom) + 8px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 flex-col gap-3 px-5 pt-[10px]">
          <span className="mx-auto h-1 w-9 rounded-[2px] bg-line" />
          <div className="flex items-center justify-between pb-2">
            <button type="button" disabled={filterCount(f) === 0} onClick={() => setFilters(NO_FILTERS)} className="text-[15px] text-brand disabled:text-muted">
              Clear
            </button>
            <h3 className="text-[17px] font-semibold text-ink">Filters</h3>
            <button type="button" onClick={onClose} className="text-[15px] font-semibold text-brand">
              Done
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-2 pt-1">
          {GROUPS.map((g) => (
            <section key={g.title} className="flex flex-col gap-[10px]">
              <h4 className="text-[13px] font-semibold uppercase tracking-[0.6px] text-muted">{g.title}</h4>
              <div className="flex flex-wrap gap-2">
                {g.items.map(({ key, label, Icon, on, flip }) => {
                  const active = on(f);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        haptic();
                        setFilters(flip(f));
                      }}
                      className={cn(
                        "flex h-10 items-center gap-[6px] rounded-full border px-[14px] text-[14px] transition-colors",
                        active ? "border-brand bg-brand text-white" : "border-line bg-white text-ink",
                      )}
                    >
                      <Icon className="size-4" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>,
    host,
  );
}
