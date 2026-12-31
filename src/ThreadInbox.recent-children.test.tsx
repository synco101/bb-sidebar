// Alexander's fork: the recent part of a card's collapsed child list.
import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { cacheSidebarSettings } from "./sidebar-settings";
import { defaultSidebarSettings, loadInboxApp, render, thread } from "./test-inbox";

await loadInboxApp();

const minute = Math.floor(Date.now() / 60_000) * 60_000;
const family = (count: number) => [
  thread({ id: "parent", title: "Parent" }),
  ...Array.from({ length: count }, (_, index) =>
    thread({
      id: `child-${index}`,
      title: `Child ${index}`,
      parentThreadId: "parent",
      updatedAt: minute - (index + 1) * 60_000,
    }),
  ),
];
const shown = () => screen.queryAllByText(/^Child \d+$/).length;

describe("recent children", () => {
  it("reveals more finished children per parent and remembers it", () => {
    const first = render(family(12));
    expect(shown()).toBe(5);
    fireEvent.click(screen.getByRole("button", { name: "Show 5 more child threads" }));
    expect(shown()).toBe(10);
    first.unmount();

    render(family(12));
    expect(shown()).toBe(10);
    fireEvent.click(screen.getByRole("button", { name: "Show all 2 hidden child threads" }));
    expect(shown()).toBe(12);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer child threads" }));
    expect(shown()).toBe(5);
  });

  it("shows no finished children and no footer when the setting is off", () => {
    cacheSidebarSettings({}, { ...defaultSidebarSettings, childRecentHours: 0 });
    render(family(7));
    expect(shown()).toBe(0);
    expect(screen.queryByRole("button", { name: /hidden child threads/ })).toBeNull();
  });
});
