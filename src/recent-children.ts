import { useCallback, useState } from "react";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { childSubtree } from "./child-status";
import { childNeedsAttention, collapsedChildThreads } from "./ChildThreadList";
import { safeSetItem } from "./lib/safe-storage";

/** How long a finished child stays in its parent's collapsed list; 0 is off. */
export const CHILD_RECENT_HOURS = [0, 6, 24, 72, 168] as const;
/** How many finished children the collapsed list keeps; 0 is no limit. */
export const CHILD_RECENT_LIMITS = [3, 5, 10, 20, 0] as const;

const DEFAULT_STEP = 5;
const HOUR_MS = 3_600_000;

export interface RecentChildrenOptions {
  hours: number;
  limit: number;
  /** Rows the user added to this parent with "Show more". */
  extra: number;
  now: number;
}

/** How many rows one "Show more" adds. */
export function recentChildrenStep(limit: number): number {
  return limit > 0 ? limit : DEFAULT_STEP;
}

/**
 * The rows of a collapsed child list. Children with something to report, and
 * the open one, always show and never use up the limit. Finished ones follow:
 * the most recently active within the window, up to the limit, then whatever
 * the user asked for on top, of any age. Each part keeps the order of `threads`.
 */
export function collapsedRowsWithRecent(
  threads: readonly PluginSidebarThread[],
  childrenByParent: ReadonlyMap<string, readonly PluginSidebarThread[]>,
  activeThreadId: string | null | undefined,
  showAttentionChildren: boolean,
  { hours, limit, extra, now }: RecentChildrenOptions,
): PluginSidebarThread[] {
  const always = collapsedChildThreads(
    threads, childrenByParent, activeThreadId, showAttentionChildren,
  );
  if (hours <= 0) return always;
  const alwaysIds = new Set(always.map((thread) => thread.id));
  const finished = threads
    .filter((thread) => !thread.isArchived && !alwaysIds.has(thread.id))
    .sort((left, right) => right.updatedAt - left.updatedAt);
  const cutoff = now - hours * HOUR_MS;
  const recent = finished.filter((thread) => thread.updatedAt >= cutoff).length;
  const kept = new Set(
    finished
      .slice(0, (limit > 0 ? Math.min(limit, recent) : recent) + extra)
      .map((thread) => thread.id),
  );
  const reports = (thread: PluginSidebarThread) =>
    showAttentionChildren &&
    childSubtree([thread], childrenByParent).some(childNeedsAttention);
  const shown = threads.filter(
    (thread) => alwaysIds.has(thread.id) || kept.has(thread.id),
  );
  return [
    ...shown.filter(reports),
    ...shown.filter((thread) => !reports(thread)),
  ];
}

const EXTRA_STORAGE_KEY = "bb-sidebar:child-extra:v1";
const MAX_STORED_PARENTS = 100;

function readExtras(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(EXTRA_STORAGE_KEY) ?? "{}",
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, count]) => Number.isInteger(count) && (count as number) > 0,
      ),
    );
  } catch {
    return {};
  }
}

/** Extra rows for one parent, remembered on this device until "Show less". */
export function useExtraChildren(
  parentThreadId: string,
): [number, (extra: number) => void] {
  const [extra, setExtra] = useState(() => readExtras()[parentThreadId] ?? 0);
  const update = useCallback(
    (next: number) => {
      setExtra(next);
      const { [parentThreadId]: _previous, ...others } = readExtras();
      const entries = Object.entries(others);
      if (next > 0) entries.push([parentThreadId, next]);
      safeSetItem(
        EXTRA_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(entries.slice(-MAX_STORED_PARENTS))),
      );
    },
    [parentThreadId],
  );
  return [extra, update];
}
