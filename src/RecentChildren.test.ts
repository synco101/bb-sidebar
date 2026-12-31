import { describe, expect, it } from "vitest";
import type { PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import { collapsedRowsWithRecent } from "./RecentChildren";

const HOUR = 3_600_000;
const now = 1_000 * HOUR;

function child(id: string, hoursAgo: number, overrides: Partial<PluginSidebarThread> = {}) {
  return {
    id,
    parentThreadId: "parent",
    isArchived: false,
    isUnread: false,
    hasPendingInteraction: false,
    indicator: "none",
    indicatorLabel: null,
    activity: { workflows: 0, backgroundAgents: 0, backgroundCommands: 0, planMode: 0, goals: 0 },
    createdAt: 0,
    updatedAt: now - hoursAgo * HOUR,
    ...overrides,
  } as PluginSidebarThread;
}

function rows(
  threads: PluginSidebarThread[],
  options: Partial<{ hours: number; limit: number; extra: number }> = {},
  active: string | null = null,
) {
  return collapsedRowsWithRecent(threads, new Map(), active, true, (thread) => thread.indicator === "runtime", {
    hours: 24,
    limit: 5,
    extra: 0,
    now,
    ...options,
  }).map((thread) => thread.id);
}

const finished = Array.from({ length: 8 }, (_, index) => child(`f${index}`, index + 1));

describe("collapsedRowsWithRecent", () => {
  it("keeps the most recent finished children, up to the limit", () => {
    expect(rows(finished)).toEqual(["f0", "f1", "f2", "f3", "f4"]);
    expect(rows(finished, { limit: 0 })).toHaveLength(8);
  });

  it("drops finished children older than the window", () => {
    expect(rows([child("new", 23), child("old", 25)])).toEqual(["new"]);
  });

  it("never limits working children and lists them first", () => {
    const working = Array.from({ length: 9 }, (_, index) => child(`w${index}`, 30, { indicator: "runtime" }));
    const result = rows([...finished, ...working]);
    expect(result.slice(0, 9)).toEqual(working.map((thread) => thread.id));
    expect(result.slice(9)).toEqual(["f0", "f1", "f2", "f3", "f4"]);
  });

  it("adds the extra rows past the limit and past the window", () => {
    expect(rows(finished, { extra: 2 })).toHaveLength(7);
    expect(rows([child("new", 1), child("old", 90)], { extra: 5 })).toEqual(["new", "old"]);
  });

  it("keeps the open child whatever its age, and hides archived ones", () => {
    expect(rows([child("open", 900), child("gone", 1, { isArchived: true })], {}, "open")).toEqual(["open"]);
  });

  it("falls back to attention only when the window is off", () => {
    expect(rows([...finished, child("w", 30, { indicator: "runtime" })], { hours: 0 })).toEqual(["w"]);
  });
});
