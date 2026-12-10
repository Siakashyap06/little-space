import { createPortal } from "react-dom";
import { Star } from "lucide-react";
import type { Cafe } from "@/lib/data";
import { cn } from "@/lib/utils";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={cn(i <= Math.round(value) ? "fill-[#b07d2c] text-[#b07d2c]" : "fill-line text-line")}
          strokeWidth={1.5}
        />
      ))}
    </span>
  );
}

export function avgRating(c: Cafe) {
  if (!c.reviews.length) return 0;
  return Math.round((c.reviews.reduce((a, r) => a + r.stars, 0) / c.reviews.length) * 10) / 10;
}

/** Small pop-up sheet with a café's reviews. */
export function ReviewsSheet({ cafe, onClose }: { cafe: Cafe; onClose: () => void }) {
  const host = document.querySelector(".shell") ?? document.body;
  const avg = avgRating(cafe);
  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${cafe.name} reviews`}>
      <div
        className="flex max-h-[75%] flex-col gap-4 rounded-t-[28px] bg-canvas px-5 pt-[10px] shadow-sheet animate-rise"
        style={{ paddingBottom: "max(20px, calc(var(--safe-bottom) + 8px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto h-1 w-9 rounded-[2px] bg-line" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[20px] font-semibold tracking-[-0.4px] text-ink">Reviews</h3>
            <p className="mt-1 flex items-center gap-2 text-[13px] text-subtle">
              <span className="text-[15px] font-semibold text-ink">{avg.toFixed(1)}</span>
              <Stars value={avg} />
              <span>· {cafe.reviews.length} reviews</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="-my-1 py-1 text-[15px] font-semibold text-brand">
            Done
          </button>
        </div>
        <div className="no-scrollbar flex flex-col gap-2 overflow-y-auto">
          {cafe.reviews.map((r) => (
            <article key={r.name} className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-white p-[14px]">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-[12px] font-semibold text-brand">
                  {r.name[0]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] font-semibold text-ink">{r.name}</span>
                  <span className="text-[11px] text-muted">{r.when}</span>
                </span>
                <Stars value={r.stars} size={12} />
              </div>
              <p className="text-[13px] leading-[1.45] text-ink">{r.text}</p>
            </article>
          ))}
        </div>
      </div>
    </div>,
    host,
  );
}
