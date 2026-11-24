import { describe, expect, it } from "vitest";
import { withLegacyHistory, type ScorerChain } from "../src/chain.js";

const fake = (count: number, value: number, ids: string[]): ScorerChain => ({
  wallet: async () => "0x00000000000000000000000000000000000000aa",
  history: async () => ({
    sessions: ids.map(id => ({ id, buyer: "0x00000000000000000000000000000000000000b1", seller: "0x00000000000000000000000000000000000000aa", passedAmount: 10_000n, value: 100 })),
    summary: { count: String(count), value: String(value), decimals: 0 },
    block: "100",
  }),
});

describe("withLegacyHistory", () => {
  it("adds settled sessions and feedback from earlier escrows to the current one", async () => {
    const chain = withLegacyHistory(fake(1, 100, ["new-1"]), [fake(15, 1300, ["old-1", "old-2"])]);
    const h = await chain.history(306n);
    expect(h.sessions.map(s => s.id)).toEqual(["new-1", "old-1", "old-2"]);
    expect(h.summary).toEqual({ count: "16", value: "1400", decimals: 0 });
    expect(h.block).toBe("100");
  });
  it("is the current chain when there is no legacy escrow", () => {
    const current = fake(0, 0, []);
    expect(withLegacyHistory(current, [])).toBe(current);
  });
});
