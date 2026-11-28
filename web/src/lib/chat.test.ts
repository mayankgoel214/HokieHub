import { describe, expect, it } from "vitest";
import { groups, merge } from "./chat";
import type { ChatMessage } from "./types";

const m = (id: string, senderId: string, sentAt: string): ChatMessage => ({ id, conversationId: "c", senderId, body: id, sentAt });

describe("merge", () => {
  it("keeps one copy when the socket echoes a message the page already has", () => {
    const a = m("1", "me", "2026-11-28T10:00:00Z");
    expect(merge([a], [a])).toEqual([a]);
  });

  it("puts a late-arriving older message in its place", () => {
    const merged = merge([m("2", "x", "2026-11-28T10:05:00Z")], [m("1", "y", "2026-11-28T10:00:00Z")]);
    expect(merged.map((x) => x.id)).toEqual(["1", "2"]);
  });
});

describe("groups", () => {
  it("groups one person's quick messages and splits on a new speaker or a pause", () => {
    const g = groups([
      m("1", "a", "2026-11-28T10:00:00Z"),
      m("2", "a", "2026-11-28T10:01:00Z"),
      m("3", "b", "2026-11-28T10:02:00Z"),
      m("4", "b", "2026-11-28T10:20:00Z"),
    ]);
    expect(g.map((x) => x.map((y) => y.id))).toEqual([["1", "2"], ["3"], ["4"]]);
  });
});
