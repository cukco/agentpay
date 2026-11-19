import { expect, it, vi } from "vitest";
import { createChain } from "../src/chain.js";
it("indexes once, replaces the reorg tail and never commits a failed scan", async () => {
  const address = "0x0000000000000000000000000000000000000001";
  let head = 5000n,
    fail = false;
  const getLogs = vi.fn(async () => {
    if (fail) throw new Error("RPC offline");
    return [];
  });
  const client = {
    getBlockNumber: async () => head,
    getLogs,
    readContract: async () => [0n, 0n, 0],
  };
  const chain = createChain(client as never, {
    escrow: address,
    identity: address,
    reputation: address,
    startBlock: 0n,
    chainId: 43113,
  });
  await chain.history(1n);
  expect(getLogs).toHaveBeenCalledTimes(6);
  getLogs.mockClear();
  head = 5010n;
  await chain.history(1n);
  expect(getLogs).toHaveBeenCalledTimes(2);
  expect(getLogs.mock.calls[0][0]).toMatchObject({
    fromBlock: 4936n,
    toBlock: 5010n,
  });
  fail = true;
  head = 9000n;
  await expect(chain.history(1n)).rejects.toThrow("RPC offline");
  fail = false;
  getLogs.mockClear();
  await chain.history(1n);
  expect(getLogs.mock.calls[0][0]).toMatchObject({ fromBlock: 4946n });
  head = 4000n;
  getLogs.mockClear();
  await chain.history(1n);
  expect(getLogs.mock.calls[0][0]).toMatchObject({ fromBlock: 0n });
});
