import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Bell, Check, ChevronRight, LocateFixed, Pencil, RotateCcw, Ticket } from "lucide-react";
import { NavBar, Screen } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { CafePhoto } from "@/components/cafe-bits";
import { CAFES, type Cafe, type Reward } from "@/lib/data";
import { getCafe, useStore, walkTo } from "@/lib/store";
import { useNav } from "@/lib/nav";
import { useLocate } from "@/screens/explore";
import { cn, haptic } from "@/lib/utils";

/** iOS-style action sheet to confirm spending points. */
function ConfirmSheet({ reward, cafeName, onConfirm, onCancel }: { reward: Reward; cafeName: string; onConfirm: () => void; onCancel: () => void }) {
  const host = document.querySelector(".shell") ?? document.body;
  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 p-2 animate-fade-in" onClick={onCancel} role="dialog" aria-modal="true" aria-label="Confirm redemption">
      <div className="flex flex-col gap-2 animate-rise" style={{ paddingBottom: "max(8px, var(--safe-bottom))" }} onClick={(e) => e.stopPropagation()}>
        <div className="overflow-hidden rounded-[14px] bg-white text-center">
          <p className="px-4 py-4 text-[13px] font-semibold text-muted">
            {reward.title} at {cafeName}
          </p>
          <button type="button" onClick={onConfirm} className="h-14 w-full border-t border-line text-[17px] font-semibold text-brand active:bg-canvas">
            Redeem for {reward.points} pts
          </button>
        </div>
        <button type="button" onClick={onCancel} className="h-14 w-full rounded-[14px] bg-white text-[17px] font-semibold text-ink active:bg-canvas">
          Cancel
        </button>
      </div>
    </div>,
    host,
  );
}

/** Small sheet: change your display name. */
function NameSheet({ onClose }: { onClose: () => void }) {
  const { state, setProfile } = useStore();
  const [name, setName] = React.useState(state.profile.name);
  const host = document.querySelector(".shell") ?? document.body;
  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label="Edit profile">
      <form
        className="flex flex-col gap-4 rounded-t-[28px] bg-canvas px-5 pt-[10px] shadow-sheet animate-rise"
        style={{ paddingBottom: "max(20px, calc(var(--safe-bottom) + 8px))" }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) setProfile({ name: name.trim() });
          onClose();
        }}
      >
        <span className="mx-auto h-1 w-9 rounded-[2px] bg-line" />
        <h3 className="text-[20px] font-semibold tracking-[-0.4px] text-ink">Edit profile</h3>
        <input
          id="profile-name"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          aria-label="Your name"
          className="h-[46px] rounded-[14px] border border-line bg-white px-[14px] text-[16px] text-ink outline-none focus:border-brand"
        />
        <Button type="submit" disabled={!name.trim()}>
          Save
        </Button>
      </form>
    </div>,
    host,
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        haptic();
        onChange(!on);
      }}
      className={cn("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-line")}
    >
      <span className={cn("absolute left-0 top-[2px] size-[27px] rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-[2px]")} />
    </button>
  );
}

function Row({ icon, label, onClick, trailing, danger }: { icon: React.ReactNode; label: string; onClick?: () => void; trailing?: React.ReactNode; danger?: boolean }) {
  const inner = (
    <>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[9px] [&_svg]:size-[17px]", danger ? "bg-busy-soft text-busy" : "bg-brand-soft text-brand")}>{icon}</span>
      <span className={cn("flex-1 text-[15px]", danger ? "text-busy" : "text-ink")}>{label}</span>
      {trailing ?? (onClick && <ChevronRight className="size-4 text-muted" />)}
    </>
  );
  return onClick && !trailing ? (
    <button type="button" onClick={onClick} className="flex min-h-[52px] w-full items-center gap-3 text-left active:opacity-60">
      {inner}
    </button>
  ) : (
    <div className="flex min-h-[52px] items-center gap-3">{inner}</div>
  );
}

/** Me tab: profile, points, nearby rewards, codes, settings. */
export function RewardsScreen(_: { cafeId?: string }) {
  const { state, redeem, setProfile, reset } = useStore();
  const nav = useNav();
  const { locate } = useLocate();
  const [confirm, setConfirm] = React.useState<{ cafe: Cafe; reward: Reward } | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);

  const updates = Object.values(state.reports).flat().filter((r) => r.mine).length;
  const savedCount = new Set(state.lists.flatMap((l) => l.cafeIds)).size;

  // one reward per café, nearest cafés first
  const nearby = [...CAFES]
    .sort((a, b) => walkTo(a, state.location).min - walkTo(b, state.location).min)
    .map((c) => ({ cafe: c, reward: c.rewards[0] }))
    .filter((x) => x.reward)
    .slice(0, 5);
  const nextGoal = nearby.map((x) => x.reward.points).filter((p) => p > state.points).sort((a, b) => a - b)[0] ?? 300;
  const progress = Math.min(1, state.points / nextGoal);
  const codes = state.redemptions.slice().reverse();

  return (
    <>
      <Screen
        nav={
          <header className="flex h-12 shrink-0 items-center px-5">
            <h1 className="text-[22px] font-semibold tracking-[-0.5px] text-ink">Me</h1>
          </header>
        }
        bodyClassName="pt-2"
      >
        <div className="flex flex-col gap-4">
          {/* Profile + points */}
          <section className="flex flex-col gap-4 rounded-[20px] bg-brand p-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-white/20 text-[20px] font-semibold">{state.profile.name[0]?.toUpperCase()}</span>
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="truncate text-[18px] font-semibold">{state.profile.name}</p>
                <p className="text-[12px] text-white/75">
                  {updates} updates · {savedCount} saved
                </p>
              </div>
              <button type="button" onClick={() => setEditing(true)} aria-label="Edit profile" className="flex size-9 items-center justify-center rounded-full bg-white/15 active:bg-white/25">
                <Pencil className="size-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <p className="text-[32px] font-semibold leading-none tabular-nums">
                  {state.points}
                  <span className="ml-1 text-[14px] font-medium text-white/80">pts</span>
                </p>
                <p className="text-[12px] text-white/80 tabular-nums">Next at {nextGoal}</p>
              </div>
              <div className="h-[6px] overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={state.points} aria-valuemax={nextGoal}>
                <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
          </section>

          {/* Rewards near you */}
          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-[16px] font-semibold text-ink">Rewards near you</h2>
            <div className="rounded-[16px] border border-line bg-white px-[14px]">
              {nearby.map(({ cafe, reward }, i) => {
                const can = state.points >= reward.points;
                return (
                  <div key={reward.id} className={cn("flex items-center gap-3 py-[10px]", i > 0 && "border-t border-line")}>
                    <CafePhoto cafe={cafe} className="size-10 rounded-[10px]" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="truncate text-[14px] font-semibold text-ink">{reward.short ?? reward.title}</p>
                      <p className="truncate text-[12px] text-muted">{cafe.name}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!can}
                      onClick={() => {
                        haptic();
                        setConfirm({ cafe, reward });
                      }}
                      aria-label={can ? `Redeem ${reward.title} for ${reward.points} points` : `${reward.points} points needed`}
                      className={cn(
                        "h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold tabular-nums transition-transform active:scale-95",
                        can ? "bg-brand text-white" : "bg-canvas text-muted",
                      )}
                    >
                      {reward.points} pts
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Codes you've redeemed */}
          {codes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="px-1 text-[16px] font-semibold text-ink">Your codes</h2>
              <div className="rounded-[16px] border border-line bg-white px-[14px]">
                {codes.map((m, i) => {
                  const cafe = getCafe(m.cafeId);
                  const r = cafe.rewards.find((x) => x.id === m.rewardId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => nav.push({ name: "redeemed", redemptionId: m.id })}
                      className={cn("flex w-full items-center gap-3 py-[10px] text-left active:opacity-60", i > 0 && "border-t border-line")}
                    >
                      <span className="flex size-10 items-center justify-center rounded-[10px] bg-brand-soft text-brand">
                        <Ticket className="size-5" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[14px] font-semibold text-ink">{r?.short ?? r?.title}</span>
                        <span className="text-[12px] tracking-[1px] text-brand">{m.code}</span>
                      </span>
                      <ChevronRight className="size-4 text-muted" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Settings */}
          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-[16px] font-semibold text-ink">Settings</h2>
            <div className="rounded-[16px] border border-line bg-white px-[14px] [&>*+*]:border-t [&>*+*]:border-line">
              <Row icon={<Pencil />} label="Edit profile" onClick={() => setEditing(true)} />
              <Row
                icon={<Bell />}
                label="Quiet-café alerts"
                trailing={<Toggle on={state.profile.notify} onChange={(v) => setProfile({ notify: v })} label="Quiet-café alerts" />}
              />
              <Row
                icon={<LocateFixed />}
                label={state.location ? "Location on" : "Use my location"}
                onClick={() => locate()}
                trailing={state.location ? <Check className="size-5 text-brand" /> : undefined}
              />
              <Row icon={<RotateCcw />} label="Reset app data" danger onClick={() => setResetting(true)} />
            </div>
            {resetting && (
              <div className="flex items-center justify-between gap-2 rounded-[16px] bg-busy-soft p-3 animate-fade-in">
                <p className="text-[13px] font-medium text-busy">Clear points, updates and lists?</p>
                <div className="flex gap-2">
                  <Button size="md" variant="ghost" onClick={() => setResetting(false)}>
                    Cancel
                  </Button>
                  <Button
                    size="md"
                    className="border-busy bg-busy"
                    onClick={() => {
                      reset();
                      setResetting(false);
                    }}
                  >
                    Reset
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </Screen>
      {editing && <NameSheet onClose={() => setEditing(false)} />}
      {confirm && (
        <ConfirmSheet
          reward={confirm.reward}
          cafeName={confirm.cafe.name}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const red = redeem(confirm.cafe.id, confirm.reward.id);
            setConfirm(null);
            if (red) nav.push({ name: "redeemed", redemptionId: red.id });
          }}
        />
      )}
    </>
  );
}

/** 09 Redemption — just the code. */
export function RedeemedScreen({ redemptionId }: { redemptionId: string }) {
  const { state } = useStore();
  const nav = useNav();
  const red = state.redemptions.find((r) => r.id === redemptionId);
  if (!red) return null;
  const cafe = getCafe(red.cafeId);
  const reward = cafe.rewards.find((r) => r.id === red.rewardId)!;

  return (
    <Screen nav={<NavBar title="Reward redeemed" onBack={nav.pop} />}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <div className="flex size-[72px] items-center justify-center rounded-full bg-brand-soft animate-pop">
            <div className="flex size-[50px] items-center justify-center rounded-full bg-brand">
              <Check className="size-[25px] text-white" strokeWidth={2.5} />
            </div>
          </div>
          <h2 className="text-[26px] font-semibold tracking-[-0.6px] text-ink">{reward.ready ?? "Your reward is ready."}</h2>
        </div>
        <div className="flex flex-col items-center gap-3 rounded-[20px] border border-line bg-white p-5 text-center">
          <div className="flex items-center gap-2">
            <CafePhoto cafe={cafe} className="size-8 rounded-[8px]" />
            <p className="text-[15px] font-semibold text-ink">{reward.short ?? reward.title}</p>
          </div>
          <p className="select-all text-[30px] font-semibold tracking-[2px] text-brand">{red.code}</p>
          <p className="text-[11px] font-semibold tracking-[0.5px] text-muted">SHOW AT THE COUNTER</p>
        </div>
        <Button onClick={nav.pop}>
          <ArrowRight />
          Done
        </Button>
      </div>
    </Screen>
  );
}
