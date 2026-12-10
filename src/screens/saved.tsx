import * as React from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { PointsPill, Screen } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { CafePhoto } from "@/components/cafe-bits";
import { StatusDot, statusMeta } from "@/components/status-icon";
import type { Cafe } from "@/lib/data";
import { allCafes, getCafe, liveStatus, useStore, walkTo, type SavedList } from "@/lib/store";
import { useNav } from "@/lib/nav";
import { cn, haptic } from "@/lib/utils";

type Seg = "quiet" | "lists";

/** Compact, scalable row: thumbnail · name · status · walk. */
function CafeRow({ cafe, trailing }: { cafe: Cafe; trailing?: React.ReactNode }) {
  const { state } = useStore();
  const nav = useNav();
  const s = liveStatus(cafe, state.reports[cafe.id]);
  const m = statusMeta(s);
  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => nav.push({ name: "details", cafeId: cafe.id })}
        className="flex min-w-0 flex-1 items-center gap-3 py-[10px] text-left active:opacity-60"
      >
        <CafePhoto cafe={cafe} className="size-11 rounded-[12px]" />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-[15px] font-semibold text-ink">{cafe.name}</span>
          <span className="flex items-center gap-[6px] text-[12px]">
            <StatusDot crowd={s.crowd} closed={!s.open} unknown={!s.known} size={14} />
            <span className="font-medium" style={{ color: m.text }}>
              {m.label}
            </span>
            <span className="text-muted">· {walkTo(cafe, state.location).min} min walk</span>
          </span>
        </span>
        {!trailing && <ChevronRight className="size-4 shrink-0 text-muted" />}
      </button>
      {trailing}
    </div>
  );
}

function Divided({ children }: { children: React.ReactNode[] }) {
  return (
    <div className="rounded-[16px] border border-line bg-white px-[14px]">
      {children.map((c, i) => (
        <div key={i} className={cn(i > 0 && "border-t border-line")}>
          {c}
        </div>
      ))}
    </div>
  );
}

function QuietNow() {
  const { state } = useStore();
  const quiet = allCafes().filter((c) => {
    const s = liveStatus(c, state.reports[c.id]);
    return s.open && s.known && s.crowd === "quiet";
  }).sort((a, b) => walkTo(a, state.location).min - walkTo(b, state.location).min);

  return (
    <div className="flex flex-col gap-2">
      {quiet.length === 0 && <p className="px-1 py-6 text-center text-[13px] text-muted">Nothing is quiet right now.</p>}
      {quiet.length > 0 && <Divided>{quiet.map((c) => <CafeRow key={c.id} cafe={c} />)}</Divided>}
    </div>
  );
}

function ListSection({ list, open, onToggle }: { list: SavedList; open: boolean; onToggle: () => void }) {
  const { renameList, deleteList, toggleInList } = useStore();
  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState(list.name);
  const [confirm, setConfirm] = React.useState(false);
  const thumbs = list.cafeIds.slice(0, 3).map(getCafe);

  return (
    <div className="rounded-[16px] border border-line bg-white">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-[14px] py-3 text-left">
        <span className="flex -space-x-3">
          {thumbs.length ? (
            thumbs.map((c) => <CafePhoto key={c.id} cafe={c} className="size-9 rounded-[10px] border-2 border-white" />)
          ) : (
            <span className="flex size-9 items-center justify-center rounded-[10px] border border-dashed border-line text-[9px] text-muted">Empty</span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold text-ink">{list.name}</span>
          <span className="text-[12px] text-muted">
            {list.cafeIds.length} {list.cafeIds.length === 1 ? "café" : "cafés"}
          </span>
        </span>
        <ChevronDown className={cn("size-5 text-muted transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-line px-[14px] pb-2 animate-fade-in">
          {list.cafeIds.length === 0 && <p className="py-3 text-[12px] text-muted">Open a café and tap the bookmark to add it here.</p>}
          {list.cafeIds.map((id, i) => (
            <div key={id} className={cn(i > 0 && "border-t border-line")}>
              <CafeRow
                cafe={getCafe(id)}
                trailing={
                  editing ? (
                    <button type="button" onClick={() => toggleInList(list.id, id)} className="ml-2 h-8 rounded-full px-3 text-[12px] font-semibold text-busy">
                      Remove
                    </button>
                  ) : undefined
                }
              />
            </div>
          ))}

          {editing ? (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (name.trim()) renameList(list.id, name.trim());
                  setEditing(false);
                  setConfirm(false);
                }}
              >
                <input
                  id={`rename-${list.id}`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  aria-label="List name"
                  className="h-10 min-w-0 flex-1 rounded-[12px] border border-line bg-canvas px-3 text-[16px] text-ink outline-none focus:border-brand"
                />
                <Button type="submit" size="md">
                  Done
                </Button>
              </form>
              {list.id !== "saved" &&
                (confirm ? (
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <p className="text-[12px] text-muted">Delete “{list.name}”?</p>
                    <div className="flex gap-2">
                      <Button size="md" variant="ghost" onClick={() => setConfirm(false)}>
                        Cancel
                      </Button>
                      <Button size="md" className="border-busy bg-busy" onClick={() => deleteList(list.id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirm(true)} className="flex items-center gap-1 self-start py-1 text-[12px] font-semibold text-busy">
                    <Trash2 className="size-[14px]" />
                    Delete list
                  </button>
                ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-1 flex items-center gap-1 border-t border-line pt-3 text-[12px] font-semibold text-brand w-full"
            >
              <Pencil className="size-[13px]" />
              Edit list
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function MyLists() {
  const { state, createList } = useStore();
  const [openId, setOpenId] = React.useState<string | null>(state.lists[0]?.id ?? null);
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");

  return (
    <div className="flex flex-col gap-2">
      {state.lists.map((l) => (
        <ListSection key={l.id} list={l} open={openId === l.id} onToggle={() => setOpenId((o) => (o === l.id ? null : l.id))} />
      ))}
      {adding ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const id = createList(name.trim());
            haptic();
            setName("");
            setAdding(false);
            setOpenId(id);
          }}
        >
          <input
            id="saved-new-list"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => !name && setAdding(false)}
            placeholder="List name, e.g. Study spots"
            maxLength={40}
            className="h-[46px] min-w-0 flex-1 rounded-[14px] border border-line bg-white px-[14px] text-[16px] text-ink outline-none placeholder:text-[14px] placeholder:text-muted focus:border-brand"
          />
          <Button type="submit" size="md" className="h-[46px] px-5 text-[14px]" disabled={!name.trim()}>
            Create
          </Button>
        </form>
      ) : (
        <Button variant="tonal" className="h-12" onClick={() => setAdding(true)}>
          <Plus />
          New list
        </Button>
      )}
    </div>
  );
}

/** Saved tab: segmented "Quiet now" / "My lists" — everything on one screen. */
export function SavedScreen() {
  const [seg, setSeg] = React.useState<Seg>("quiet");
  return (
    <Screen
      nav={
        <header className="flex h-12 shrink-0 items-center justify-between px-5">
          <h1 className="text-[22px] font-semibold tracking-[-0.5px] text-ink">Saved</h1>
          <PointsPill />
        </header>
      }
      bodyClassName="pt-2"
    >
      <div className="flex flex-col gap-3">
        <div className="flex rounded-[12px] bg-brand-soft p-1" role="tablist" aria-label="Saved views">
          {(
            [
              ["quiet", "Quiet now"],
              ["lists", "My lists"],
            ] as [Seg, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={seg === id}
              onClick={() => {
                haptic();
                setSeg(id);
              }}
              className={cn(
                "flex h-9 flex-1 items-center justify-center gap-[6px] rounded-[9px] text-[13px] transition-colors",
                seg === id ? "bg-white font-semibold text-ink shadow-marker" : "text-subtle",
              )}
            >
              {id === "quiet" && <StatusDot crowd="quiet" size={14} />}
              {label}
            </button>
          ))}
        </div>
        {seg === "quiet" ? <QuietNow /> : <MyLists />}
      </div>
    </Screen>
  );
}
