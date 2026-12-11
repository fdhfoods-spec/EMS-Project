"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Search, Sparkles } from "lucide-react";

import { commandMenuGroups } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AppAuth } from "@/components/layout/types";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

interface FlatItem {
  label: string;
  description?: string;
  href: string;
  icon: (typeof commandMenuGroups)[number]["items"][number]["icon"];
  group: string;
}

export function CommandPalette({ auth }: { auth: AppAuth }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((previous) => !previous);
      }
    };
    const onOpenEvent = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("orbit:open-command", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("orbit:open-command", onOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const groups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return commandMenuGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.href.startsWith("/admin") && auth?.role !== "admin") return false;
          if (!normalized) return true;
          return (
            item.label.toLowerCase().includes(normalized) ||
            item.description?.toLowerCase().includes(normalized)
          );
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [query, auth?.role]);

  const flatItems = useMemo<FlatItem[]>(
    () =>
      groups.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label })),
      ),
    [groups],
  );

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((previous) =>
        flatItems.length ? (previous + 1) % flatItems.length : 0,
      );
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((previous) =>
        flatItems.length
          ? (previous - 1 + flatItems.length) % flatItems.length
          : 0,
      );
    }
    if (event.key === "Enter") {
      const item = flatItems[activeIndex];
      if (item) go(item.href);
    }
  };

  let runningIndex = -1;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        hideClose
        className="top-[14%] max-w-[580px] translate-y-0 gap-0 overflow-hidden rounded-3xl p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">Search Orbit</DialogTitle>
        <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3.5">
          <Search className="size-4 shrink-0 text-primary" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search people, pages, actions…"
            className="h-6 flex-1 bg-transparent text-[14px] font-medium text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <kbd className="rounded-md border border-border/70 bg-secondary/70 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="hide-scrollbar max-h-[min(420px,55vh)] overflow-y-auto p-2">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-muted-foreground">
                <Search className="size-5" />
              </span>
              <p className="mt-3 text-sm font-semibold">No results for “{query}”</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Try searching for people, attendance, or ideas.
              </p>
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-1">
                <p className="px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/60">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    runningIndex += 1;
                    const index = runningIndex;
                    const Icon = item.icon;
                    const isActive = index === activeIndex;
                    return (
                      <button
                        key={`${group.label}-${item.label}`}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => go(item.href)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors",
                          isActive
                            ? "bg-primary-soft/80 text-foreground"
                            : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-lg border border-border/60 bg-card/80",
                            isActive && "border-primary/20 bg-card text-primary",
                          )}
                        >
                          <Icon className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">
                            {item.label}
                          </span>
                          {item.description ? (
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {item.description}
                            </span>
                          ) : null}
                        </span>
                        {isActive ? (
                          <ArrowRight className="size-3.5 shrink-0 text-primary" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 bg-secondary/30 px-4 py-2.5 text-[10.5px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3 text-primary" />
            Orbit command menu
          </span>
          <span className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border/70 bg-card px-1 py-0.5">↑</kbd>
              <kbd className="rounded border border-border/70 bg-card px-1 py-0.5">↓</kbd>
              navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="size-3" /> open
            </span>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
