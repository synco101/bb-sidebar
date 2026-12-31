import { useCallback, useState, type ReactNode } from "react";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { childStatusKind, childSubtree, type ThreadWorking } from "./child-status";
import { collapsedChildThreads } from "./ChildThreadList";
import { safeSetItem } from "./lib/safe-storage";
import { readStorageRaw } from "./lib/storage-codec";
import { STORAGE_KEYS } from "./lib/storage-keys";

/** How long a finished child stays in its parent's collapsed list; 0 is off. */
export const CHILD_RECENT_HOURS = [0, 6, 24, 72, 168] as const;
/** How many finished children the collapsed list keeps; 0 is no limit. */
export const CHILD_RECENT_LIMITS = [3, 5, 10, 20, 0] as const;

const DEFAULT_STEP = 5;
const HOUR_MS = 3_600_000;

interface RecentChildrenOptions {
  hours: number;
  limit: number;
  /** Rows the user added to this parent with "Show more". */
  extra: number;
  now: number;
}

/** How many rows one "Show more" adds. */
function recentChildrenStep(limit: number): number {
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
  isWorking: ThreadWorking,
  { hours, limit, extra, now }: RecentChildrenOptions,
): PluginSidebarThread[] {
  const always = collapsedChildThreads(threads, childrenByParent, activeThreadId, showAttentionChildren, isWorking);
  if (hours <= 0) return always;
  const alwaysIds = new Set(always.map((thread) => thread.id));
  const finished = threads
    .filter((thread) => !thread.isArchived && !alwaysIds.has(thread.id))
    .sort((left, right) => right.updatedAt - left.updatedAt);
  const cutoff = now - hours * HOUR_MS;
  const recent = finished.filter((thread) => thread.updatedAt >= cutoff).length;
  const kept = new Set(
    finished.slice(0, (limit > 0 ? Math.min(limit, recent) : recent) + extra).map((thread) => thread.id),
  );
  const reports = (thread: PluginSidebarThread) =>
    showAttentionChildren &&
    childSubtree([thread], childrenByParent).some((child) => childStatusKind(child, isWorking) !== null);
  const shown = threads.filter((thread) => alwaysIds.has(thread.id) || kept.has(thread.id));
  return [...shown.filter(reports), ...shown.filter((thread) => !reports(thread))];
}

const MAX_STORED_PARENTS = 100;

function readExtras(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(readStorageRaw(STORAGE_KEYS.childExtra.key) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(([, count]) => Number.isInteger(count) && (count as number) > 0),
    );
  } catch {
    return {};
  }
}

/** Extra rows for one parent, remembered on this device until "Show less". */
function useExtraChildren(parentThreadId: string): [number, (extra: number) => void] {
  const [extra, setExtra] = useState(() => readExtras()[parentThreadId] ?? 0);
  const update = useCallback(
    (next: number) => {
      setExtra(next);
      const { [parentThreadId]: _previous, ...others } = readExtras();
      const entries = Object.entries(others);
      if (next > 0) entries.push([parentThreadId, next]);
      safeSetItem(STORAGE_KEYS.childExtra.key, JSON.stringify(Object.fromEntries(entries.slice(-MAX_STORED_PARENTS))));
    },
    [parentThreadId],
  );
  return [extra, update];
}

/**
 * Fork: what a card's collapsed child list shows, and the row under it that
 * reveals the rest. No footer while the setting is off.
 */
export function useRecentChildRows({
  parentThreadId,
  threads,
  childrenByParent,
  activeThreadId,
  showAttentionChildren,
  isWorking,
  now,
  hours,
  limit,
  expanded,
  onToggle,
}: {
  parentThreadId: string;
  threads: readonly PluginSidebarThread[];
  childrenByParent: ReadonlyMap<string, readonly PluginSidebarThread[]>;
  activeThreadId: string | null;
  showAttentionChildren: boolean;
  isWorking: ThreadWorking;
  now: number;
  hours: number;
  limit: number;
  expanded: boolean;
  onToggle: () => void;
}): { collapsedRows: readonly PluginSidebarThread[]; footer: ReactNode } {
  const [extra, setExtra] = useExtraChildren(parentThreadId);
  const collapsedRows = collapsedRowsWithRecent(
    threads,
    childrenByParent,
    activeThreadId,
    showAttentionChildren,
    isWorking,
    { hours, limit, extra, now },
  );
  const count = threads.filter((child) => !child.isArchived).length;
  const hidden = expanded ? 0 : count - collapsedRows.length;
  const canCollapse = expanded || extra > 0;
  const step = recentChildrenStep(limit);
  const footer =
    hours > 0 && (hidden > 0 || canCollapse) ? (
      <ChildThreadListFooter
        hidden={hidden}
        step={step}
        canCollapse={canCollapse}
        onShowMore={() => setExtra(extra + step)}
        onShowAll={onToggle}
        onShowLess={() => {
          setExtra(0);
          if (expanded) onToggle();
        }}
      />
    ) : null;
  return { collapsedRows, footer };
}

/** The last row of a card's child list: reveal hidden children, or fold back. */
function ChildThreadListFooter({
  hidden,
  step,
  canCollapse,
  onShowMore,
  onShowAll,
  onShowLess,
}: {
  hidden: number;
  step: number;
  canCollapse: boolean;
  onShowMore: () => void;
  onShowAll: () => void;
  onShowLess: () => void;
}) {
  const button = (label: string, text: string, onClick: () => void) => (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      className="pointer-events-auto rounded px-1 py-0.5 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
    >
      {text}
    </button>
  );
  return (
    <li data-child-list-footer="" className="flex list-none items-center gap-1 pl-2 text-2xs text-muted-foreground">
      {hidden > step ? button(`Show ${step} more child threads`, `+${step} more`, onShowMore) : null}
      {hidden > 0 ? button(`Show all ${hidden} hidden child threads`, `Show all (${hidden})`, onShowAll) : null}
      {canCollapse ? button("Show fewer child threads", "Show less", onShowLess) : null}
    </li>
  );
}
