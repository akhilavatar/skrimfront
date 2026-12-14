import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getGroup: vi.fn(async (id: string) => ({
    conversationId: id, name: "Telugu Squad", avatarUrl: null, createdBy: "u-owner", createdAt: "", memberCount: 2, myRole: "member",
    members: [
      { userId: "u-owner", role: "owner", joinedAt: "2026-01-01", displayName: "Rajani", username: "rajani09", avatarUrl: null },
      { userId: "u-ann", role: "member", joinedAt: "2026-01-02", displayName: "Ann", username: "ann", avatarUrl: null },
    ],
  })),
}));
vi.mock("../groupsApi", async () => ({ ...(await vi.importActual<any>("../groupsApi")), getGroup: api.getGroup }));
vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));
vi.mock("../contactResolution", () => ({ listResolvedContacts: () => [] }));
(globalThis as any).window = (globalThis as any).window || { dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };
(globalThis as any).CustomEvent = (globalThis as any).CustomEvent || class { constructor(public type: string, public init?: any) {} };

import { fetchGroupMembers, resolveGroupSenderDisplay } from "../groupChatMembership";
import { isRealGroupId } from "../groupsApi";

describe("real groups", () => {
  it("group calls + chat use the real member list and real names", async () => {
    expect(isRealGroupId("gconv-u-owner-1-abcd1234")).toBe(true);
    const members = await fetchGroupMembers("gconv-u-owner-1-abcd1234");
    expect(members.map(m => [m.userId, m.role])).toEqual([["u-owner", "admin"], ["u-ann", "member"]]);
    const who = resolveGroupSenderDisplay("gconv-u-owner-1-abcd1234", "u-ann");
    expect(who.senderName).toBe("Ann"); // not "Member #…"
    expect(resolveGroupSenderDisplay("gconv-u-owner-1-abcd1234", "u-owner").senderIsAdmin).toBe(true);
  });
});
