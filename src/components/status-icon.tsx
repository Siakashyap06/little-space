import { Flame, User, Users } from "lucide-react";
import { CROWD_META, type Crowd } from "@/lib/data";
import { cn } from "@/lib/utils";

export const UNKNOWN_META = { label: "No updates", long: "No updates yet", text: "#6e776f", dot: "#a9afa6", soft: "#ecebe5" };

/** Label + colors for a café's live status (closed, no data yet, or a crowd level). */
export function statusMeta(s: { open: boolean; known: boolean; crowd: Crowd }) {
  if (!s.open) return CLOSED_META;
  if (!s.known) return UNKNOWN_META;
  return CROWD_META[s.crowd];
}

export const CLOSED_META = { label: "Closed", long: "Closed", text: "#6e776f", dot: "#9aa198", soft: "#ecebe5" };

/** Icon for a crowd level: one person (quiet), two people (moderate), flame (very busy). */
export function CrowdGlyph({ crowd, className, strokeWidth = 2.2 }: { crowd: Crowd; className?: string; strokeWidth?: number }) {
  if (crowd === "quiet") return <User className={className} strokeWidth={strokeWidth} />;
  if (crowd === "moderate") return <Users className={className} strokeWidth={strokeWidth} />;
  return <Flame className={className} strokeWidth={strokeWidth} />;
}

/** Filled color disc with a white glyph — used on map pins, legend, lists. */
export function StatusDot({ crowd, closed, unknown, size = 18, className }: { crowd: Crowd; closed?: boolean; unknown?: boolean; size?: number; className?: string }) {
  const color = closed ? CLOSED_META.dot : unknown ? UNKNOWN_META.dot : CROWD_META[crowd].dot;
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full text-white", className)}
      style={{ width: size, height: size, background: color }}
    >
      {unknown && !closed ? (
        <span className="font-semibold leading-none" style={{ fontSize: size * 0.6 }}>?</span>
      ) : closed ? (
        <span className="block rounded-full bg-white" style={{ width: size * 0.3, height: size * 0.3 }} />
      ) : (
        <span className="block [&>svg]:h-full [&>svg]:w-full" style={{ width: size * 0.62, height: size * 0.62 }}>
          <CrowdGlyph crowd={crowd} strokeWidth={2.4} />
        </span>
      )}
    </span>
  );
}
