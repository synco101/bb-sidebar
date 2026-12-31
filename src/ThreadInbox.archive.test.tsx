// Alexander's fork: archiving Settled threads and the Archived shelf.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderSlot } from "@get-bb/plugin-sdk/testing/app";
import { defaultSidebarSettings, loadInboxApp, renderReadyInbox, sidebarSettings, thread } from "./test-inbox";

await loadInboxApp();

const projects = ["proj_1", "proj_2"].map((id, index) => ({
  id,
  name: ["bb", "Git-Local"][index]!,
  isPersonal: false,
  href: "",
  settingsHref: "",
}));
const settledRows = (ids: string[]) => ({
  rows: ids.map((threadId) => ({ threadId, settledAt: 200, snoozedUntil: null, snoozedAt: null })),
});
const many = (count: number) =>
  Array.from({ length: count }, (_, index) => thread({ id: `thr_${index}`, title: `Done ${index}` }));
const archiveMock = (archived: number) =>
  vi.fn((_input: { threadIds: string[] }) => ({
    archived,
    failures: [] as Array<{ threadId: string; error: string }>,
  }));

async function confirmArchive(scope: HTMLElement, count: number, archiveThreads: ReturnType<typeof archiveMock>) {
  fireEvent.click(await within(scope).findByRole("button", { name: "Archive all settled threads" }));
  const dialog = await screen.findByRole("dialog", { name: `Archive ${count} settled threads?` });
  expect(archiveThreads).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Archive all" }));
  await waitFor(() => expect(archiveThreads).toHaveBeenCalledTimes(1));
  expect([...archiveThreads.mock.calls[0]![0].threadIds].sort()).toEqual(
    many(count)
      .map(({ id }) => id)
      .sort(),
  );
}

describe("archiving", () => {
  it("archives every Settled thread from settings after one confirmation", async () => {
    const archiveThreads = archiveMock(2);
    renderSlot(
      sidebarSettings,
      {},
      {
        sidebarThreads: { status: "ready", threads: many(2), projects },
        rpc: {
          getSidebarSettings: () => defaultSidebarSettings,
          listProjects: () => ({ projects: [] }),
          listProjectIconSettings: () => ({ projects: [] }),
          listLifecycle: () => settledRows(["thr_0", "thr_1"]),
          archiveThreads: (input) => archiveThreads(input as { threadIds: string[] }),
        },
      },
    );
    await confirmArchive(await screen.findByRole("region", { name: "Archiving" }), 2, archiveThreads);
  });

  it("archives every Settled thread from the shelf header, beyond the first page", async () => {
    const archiveThreads = archiveMock(12);
    renderReadyInbox({
      threads: many(12),
      rpc: {
        getSidebarSettings: () => defaultSidebarSettings,
        listLifecycle: () => settledRows(many(12).map(({ id }) => id)),
        archiveThreads: (input) => archiveThreads(input as { threadIds: string[] }),
      },
    });
    await confirmArchive(await screen.findByRole("region", { name: "Settled" }), 12, archiveThreads);
  });

  it("archives one Settled thread from its row", async () => {
    const archiveThreads = archiveMock(1);
    localStorage.setItem("bb-sidebar:shelf-expansion:v1", JSON.stringify({ settled: true }));
    renderReadyInbox({
      threads: many(1),
      rpc: {
        getSidebarSettings: () => defaultSidebarSettings,
        listLifecycle: () => settledRows(["thr_0"]),
        archiveThreads: (input) => archiveThreads(input as { threadIds: string[] }),
      },
    });
    const shelf = await screen.findByRole("region", { name: "Settled" });
    fireEvent.click(await within(shelf).findByRole("button", { name: "Archive thread" }));
    await waitFor(() => expect(archiveThreads).toHaveBeenCalledWith({ threadIds: ["thr_0"] }));
  });
});

describe("Archived shelf", () => {
  it("lists archived threads only once opened, and restores them", async () => {
    const unarchiveThread = vi.fn(() => ({ ok: true }));
    renderReadyInbox({
      threads: [
        thread({ id: "live", title: "Live" }),
        thread({ id: "old", title: "Old work", isArchived: true, archivedAt: 500 }),
      ],
      rpc: {
        getSidebarSettings: () => defaultSidebarSettings,
        listLifecycle: () => ({ rows: [] }),
        unarchiveThread,
      },
    });
    const shelf = await screen.findByRole("region", { name: "Archived" });
    expect(within(shelf).queryByText("Old work")).toBeNull();
    fireEvent.click(within(shelf).getByRole("button", { name: "Archived" }));
    await within(shelf).findByText("Old work");
    expect(within(shelf).queryByText("Live")).toBeNull();
    fireEvent.click(within(shelf).getByRole("button", { name: "Restore from archive" }));
    await waitFor(() => expect(unarchiveThread).toHaveBeenCalledWith({ threadId: "old" }));
  });

  it("orders archived threads newest first and shows their dates", async () => {
    const day = 86_400_000;
    const now = Date.now();
    renderReadyInbox({
      projects,
      threads: [
        thread({
          id: "a",
          title: "Fix login",
          isArchived: true,
          archivedAt: now - 20 * day,
          createdAt: now - 30 * day,
        }),
        thread({ id: "b", title: "Write report", projectId: "proj_2", isArchived: true, archivedAt: now - day }),
      ],
      rpc: { getSidebarSettings: () => defaultSidebarSettings, listLifecycle: () => ({ rows: [] }) },
    });
    const shelf = await screen.findByRole("region", { name: "Archived" });
    fireEvent.click(within(shelf).getByRole("button", { name: "Archived" }));
    const row = (await within(shelf).findByText("Fix login")).closest("li")!;
    expect(within(row).getByLabelText("Archived 2w ago")).toBeTruthy();
    expect(row.querySelector("a")!.title).toBe(
      `Started ${new Date(now - 30 * day).toLocaleDateString()} · Archived ${new Date(now - 20 * day).toLocaleDateString()}`,
    );
    expect(
      within(shelf)
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label")),
    ).toEqual(["Git-Local · Write report", "bb · Fix login"]);
  });
});
