import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { cn, haptic } from "@/lib/utils";

/** iOS-style sheet: tick the lists a café belongs to, or make a new one. */
export function SaveSheet({ cafeId, cafeName, onClose }: { cafeId: string; cafeName: string; onClose: () => void }) {
  const { state, toggleInList, createList } = useStore();
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const host = document.querySelector(".shell") ?? document.body;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    createList(n, cafeId);
    haptic();
    setName("");
    setAdding(false);
  };

  return createPortal(
    <div className="absolute inset-0 z-[900] flex flex-col justify-end bg-black/30 animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Save ${cafeName}`}>
      <div
        className="flex max-h-[80%] flex-col gap-4 rounded-t-[28px] bg-canvas px-5 pt-[10px] shadow-sheet animate-rise"
        style={{ paddingBottom: "max(20px, calc(var(--safe-bottom) + 8px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto h-1 w-9 rounded-[2px] bg-line" />
        <div className="flex items-baseline justify-between">
          <h3 className="text-[20px] font-semibold tracking-[-0.4px] text-ink">Save to a list</h3>
          <button type="button" onClick={onClose} className="-my-2 py-2 text-[15px] font-semibold text-brand">
            Done
          </button>
        </div>
        <div className="no-scrollbar flex flex-col overflow-y-auto rounded-[16px] border border-line bg-white">
          {state.lists.map((l, i) => {
            const on = l.cafeIds.includes(cafeId);
            return (
              <button
                key={l.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => {
                  haptic();
                  toggleInList(l.id, cafeId);
                }}
                className={cn("flex min-h-[54px] items-center gap-3 px-4 text-left active:bg-canvas", i > 0 && "border-t border-line")}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[15px] font-semibold text-ink">{l.name}</span>
                  <span className="text-[11px] text-muted">
                    {l.cafeIds.length} {l.cafeIds.length === 1 ? "café" : "cafés"}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex size-[23px] items-center justify-center rounded-full border-[1.5px] transition-colors",
                    on ? "border-brand bg-brand" : "border-line bg-white",
                  )}
                >
                  {on && <Check className="size-[15px] text-white" strokeWidth={2.5} />}
                </span>
              </button>
            );
          })}
        </div>
        {adding ? (
          <form onSubmit={add} className="flex gap-2">
            <input
              id="new-list-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="List name, e.g. Study spots"
              maxLength={40}
              className="h-[46px] min-w-0 flex-1 rounded-[14px] border border-line bg-white px-[14px] text-[16px] text-ink outline-none placeholder:text-[14px] placeholder:text-muted focus:border-brand"
            />
            <Button type="submit" size="md" className="h-[46px] px-5 text-[14px]" disabled={!name.trim()}>
              Create
            </Button>
          </form>
        ) : (
          <Button variant="tonal" onClick={() => setAdding(true)}>
            <Plus />
            New list
          </Button>
        )}
      </div>
    </div>,
    host,
  );
}
