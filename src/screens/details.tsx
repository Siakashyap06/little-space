import * as React from "react";
import { Bookmark, ChevronRight, Navigation } from "lucide-react";
import { ReviewsSheet, Stars, avgRating } from "@/components/reviews-sheet";
import { NavBar, Screen } from "@/components/layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { CafePhoto } from "@/components/cafe-bits";
import { StatusDot, statusMeta } from "@/components/status-icon";
import { SaveSheet } from "@/components/save-sheet";
import { HourlyChart, chartWindow, quietHint } from "@/components/hourly-chart";
import { CROWD_META, DAYS, DAY_NAMES, hourLabel, hoursLine } from "@/lib/data";
import { getCafe, liveStatus, savedIn, useStore, walkTo } from "@/lib/store";
import { useNav } from "@/lib/nav";
import { cn, haptic } from "@/lib/utils";

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon → Sun


export function DetailsScreen({ cafeId }: { cafeId: string }) {
  const { state } = useStore();
  const nav = useNav();
  const [saving, setSaving] = React.useState(false);
  const [reviewsOpen, setReviewsOpen] = React.useState(false);
  const cafe = getCafe(cafeId);
  const now = new Date();
  const today = now.getDay();
  const hourNow = now.getHours();
  const live = liveStatus(cafe, state.reports[cafe.id], now);
  const walk = walkTo(cafe, state.location);
  const saved = savedIn(state.lists, cafe.id);
  const perk = cafe.rewards[0];
  const directions = cafe.live
    ? `https://maps.apple.com/?daddr=${cafe.lat},${cafe.lng}&q=${encodeURIComponent(cafe.name)}&dirflg=w`
    : `https://maps.apple.com/?daddr=${encodeURIComponent(`${cafe.address}, New York, NY`)}&dirflg=w`;
  const m = statusMeta(live);

  // When to go: day + hour picker (was the separate Trends screen)
  const hours = chartWindow(cafe.open, cafe.close, hourNow);
  const [day, setDay] = React.useState(today);
  const isToday = day === today;
  const nowInRange = isToday && live.open && hours.includes(hourNow);
  const [sel, setSel] = React.useState<number>(nowInRange ? hourNow : hours[Math.floor(hours.length / 2)]);
  const bars = hours.map((h) => ({
    hour: h,
    typical: cafe.typical[day][h],
    live: nowInRange && h === hourNow ? { crowd: live.crowd } : undefined,
  }));

  return (
    <>
      <Screen
        nav={<NavBar title="Café details" onBack={nav.pop} />}
        bodyClassName="pt-2"
        action={
          <div className="flex flex-col gap-2">
            <Button className="disabled:opacity-50" disabled={!live.open} onClick={() => nav.push({ name: "update-crowd", cafeId: cafe.id })}>
              {live.open ? "Share an update · +10 pts" : `Opens at ${hourLabel(cafe.open, true)}`}
            </Button>
            <a
              href={directions}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "tonal", size: "lg" }), "h-12")}
              onClick={() => haptic()}
            >
              <Navigation />
              Directions · {walk.min} min walk
            </a>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {/* Banner */}
          <div className="relative">
            <CafePhoto cafe={cafe} eager className="h-[140px] w-full rounded-[20px]" />
            <button
              type="button"
              aria-label={saved ? "Saved — edit lists" : "Save to a list"}
              aria-pressed={saved}
              onClick={() => {
                haptic();
                setSaving(true);
              }}
              className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-white/95 text-brand shadow-marker active:scale-95"
            >
              <Bookmark className={cn("size-5", saved && "fill-brand")} strokeWidth={2} />
            </button>
          </div>

          <div className="flex flex-col gap-[3px]">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="min-w-0 text-[26px] font-semibold leading-tight tracking-[-0.7px] text-ink">{cafe.name}</h2>
              <p className="shrink-0 text-[11px] text-brand">{hoursLine(cafe)}</p>
            </div>
            <p className="text-[12px] leading-[1.4] text-muted">
              {cafe.address} · {cafe.neighborhood}
            </p>
          </div>

          {/* When to go */}
          <section className="flex flex-col gap-3 rounded-[16px] border border-line bg-white p-[14px]">
            {/* Right now — same color as the map pin */}
            <div className="flex items-center gap-[10px] rounded-[12px] px-3 py-[10px]" style={{ background: m.soft }}>
              <StatusDot crowd={live.crowd} closed={!live.open} unknown={!live.known} size={26} />
              <p className="min-w-0 flex-1 truncate text-[15px] font-semibold" style={{ color: m.text }}>
                {live.open ? m.long : "Closed now"}
              </p>
              <p className="shrink-0 text-[11px] text-subtle">{!live.open ? hoursLine(cafe) : live.known ? live.updatedLabel.replace("Updated ", "") : "Be the first"}</p>
            </div>
            {cafe.live ? (
              <p className="text-[12px] leading-[1.45] text-muted">Busy times appear here once people start sharing updates.</p>
            ) : (
            <>
            <div className="flex items-baseline justify-between">
              <h3 className="text-[15px] font-semibold text-ink">When to go</h3>
              <p className="text-[11px] text-muted">{isToday ? "Today" : `Typical ${DAY_NAMES[day]}`}</p>
            </div>
            <div className="flex gap-1" role="tablist" aria-label="Day of week">
              {ORDER.map((d) => {
                const on = d === day;
                return (
                  <button
                    key={d}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => {
                      haptic();
                      setDay(d);
                      setSel(d === today && hours.includes(hourNow) ? hourNow : hours[Math.floor(hours.length / 2)]);
                    }}
                    className={cn(
                      "flex h-9 min-w-0 flex-1 items-center justify-center rounded-[10px] text-[11px] transition-colors",
                      on ? "bg-brand font-semibold text-white" : "bg-canvas text-subtle",
                    )}
                  >
                    {DAYS[d]}
                  </button>
                );
              })}
            </div>
            <HourlyChart size="sm" bars={bars} nowHour={nowInRange ? hourNow : undefined} selected={sel} onSelect={setSel} />
            <p className="text-[11px] leading-[1.4] text-muted">
              {quietHint(hours.map((h) => ({ hour: h, v: cafe.typical[day][h] })), isToday ? Math.max(hourNow, hours[0]) : hours[0])}
            </p>
            </>
            )}
          </section>

          {/* Reviews — opens a small sheet */}
          {cafe.reviews.length > 0 && (
          <button
            type="button"
            onClick={() => {
              haptic();
              setReviewsOpen(true);
            }}
            className="flex items-center gap-3 rounded-[16px] border border-line bg-white p-[14px] text-left active:bg-canvas"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-2">
                <span className="text-[16px] font-semibold text-ink">{avgRating(cafe).toFixed(1)}</span>
                <Stars value={avgRating(cafe)} />
                <span className="text-[12px] text-muted">· {cafe.reviews.length} reviews</span>
              </span>
              <span className="truncate text-[12px] text-subtle">“{cafe.reviews[0]?.text}”</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" />
          </button>
          )}

          {perk && (
            <button
              type="button"
              onClick={() => nav.switchTab("rewards", { name: "rewards", cafeId: cafe.id })}
              className="flex h-[50px] items-center justify-between gap-3 rounded-[16px] bg-moderate-soft px-3 text-left active:opacity-80"
            >
              <span className="truncate text-[13px] font-semibold text-ink">{perk.short ?? perk.title}</span>
              <span className="shrink-0 text-[12px] font-medium text-brand">{perk.points} pts · View reward →</span>
            </button>
          )}
        </div>
      </Screen>
      {reviewsOpen && <ReviewsSheet cafe={cafe} onClose={() => setReviewsOpen(false)} />}
      {saving && <SaveSheet cafeId={cafe.id} cafeName={cafe.name} onClose={() => setSaving(false)} />}
    </>
  );
}
