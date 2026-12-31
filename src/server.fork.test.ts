// @vitest-environment jsdom
// Alexander's fork: archive RPCs and the move of a fork database to 0.3.
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { loadPlugin } from "./test-server";
import { createWired } from "./test-wired";

const FORK_MIGRATIONS = [
  "ALTER TABLE sidebar_settings ADD COLUMN child_recent_hours INTEGER NOT NULL DEFAULT 24",
  "ALTER TABLE sidebar_settings ADD COLUMN child_recent_limit INTEGER NOT NULL DEFAULT 5",
];
const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

/** A database as the fork's last 0.2 release left it. */
function forkDatabase(settings: string) {
  const directory = mkdtempSync(join(tmpdir(), "sidebar-fork-"));
  directories.push(directory);
  const path = join(directory, "sidebar.sqlite");
  copyFileSync(join(process.cwd(), "src/fixtures/sidebar-main-3578240.sqlite"), path);
  const db = new Database(path);
  const { next } = db.prepare("SELECT COUNT(*) AS next FROM _bb_migrations").get() as { next: number };
  FORK_MIGRATIONS.forEach((statement, index) => {
    db.exec(statement);
    db.prepare("INSERT INTO _bb_migrations (id, applied_at, statement_hash) VALUES (?, ?, ?)").run(
      next + index,
      1,
      createHash("sha256").update(statement).digest("hex"),
    );
  });
  db.exec(`UPDATE sidebar_settings SET ${settings} WHERE id = 1`);
  db.close();
  return path;
}

describe("fork database", () => {
  it.each([
    [
      "child_recent_hours = 72, child_recent_limit = 10, archived_shelf_enabled = 0",
      { childRecentHours: 72, childRecentLimit: 10, archivedShelfEnabled: false },
    ],
    [
      "child_recent_hours = 0, child_recent_limit = 0, archived_shelf_enabled = 1",
      { childRecentHours: 0, childRecentLimit: 0, archivedShelfEnabled: true },
    ],
  ])("carries %s into the JSON settings", async (sql, expected) => {
    const wired = await createWired([], { fixture: forkDatabase(sql) });
    expect(await wired.call("getSidebarSettings")).toMatchObject({
      ...expected,
      snoozePresets: "1h, 4h, 2d",
      childSortField: "activity",
      childSortDirection: "descending",
    });
  });

  it("refuses an upstream database that already passed the fork's place in the list", async () => {
    await expect(
      createWired([], { fixture: join(process.cwd(), "src/fixtures/sidebar-json-e77d70b.sqlite") }),
    ).rejects.toThrow("migration 20 does not match");
  });
});

describe("fork archive RPCs", () => {
  it("archives without bb's dialog, stops the agent, and reports each failure", async () => {
    const harness = await loadPlugin();
    harness.inspection.sdk.stub("threads.archive", async ({ threadId }: { threadId: string }) => {
      if (threadId === "bad") throw new Error("busy");
      return { ok: true };
    });
    harness.inspection.sdk.stub("threads.stop", async () => {
      throw new Error("already stopped");
    });
    const result = await harness.behavior.callRpc("archiveThreads", { threadIds: ["good", "bad"] });
    expect(result).toEqual({ archived: 1, failures: [{ threadId: "bad", error: "busy" }] });
    expect(harness.inspection.sdk.callsTo("threads.stop")).toEqual([[{ threadId: "good" }]]);
  });

  it("restores one thread", async () => {
    const harness = await loadPlugin();
    harness.inspection.sdk.stub("threads.unarchive", async () => ({ ok: true }));
    await harness.behavior.callRpc("unarchiveThread", { threadId: "old" });
    expect(harness.inspection.sdk.callsTo("threads.unarchive")).toEqual([[{ threadId: "old" }]]);
  });
});
