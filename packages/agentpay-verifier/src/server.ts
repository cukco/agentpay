import { createPublicClient, fallback, http } from "viem";
import { avalanche, avalancheFuji } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { createChain } from "./chain.js";
import { loadConfig } from "./config.js";
import { createBodyCipher } from "./crypto.js";
import { openDatabase } from "./db.js";
import { purgeBodies } from "./purge.js";
import { createSigner } from "./signer.js";
import { syncSessions } from "./sync.js";

export function startVerifier(env: NodeJS.ProcessEnv) {
  const config = loadConfig(env);
  const signer = createSigner(privateKeyToAccount(config.privateKey), avalancheFuji.id, config.escrow);
  const fuji = createPublicClient({ chain: avalancheFuji, transport: fallback(config.fuji.map(url => http(url))) });
  const mainnet = config.mainnet.map(url => createPublicClient({ chain: avalanche, transport: http(url) }));
  const chain = createChain(fuji, [mainnet[0], mainnet[1]], config.escrow, signer.address);
  const db = openDatabase(config.databasePath, createBodyCipher(config.bodyKey));
  const clock = () => Math.floor(Date.now() / 1000);
  const app = createApp({ db, signer, chain, clock, config });

  let syncInProgress = false;
  async function sync() {
    if (syncInProgress) return;
    syncInProgress = true;
    try {
      await syncSessions(db, chain, clock, config.startBlock);
    } catch {
      console.warn("Verifier session sync failed; retry scheduled");
    } finally {
      syncInProgress = false;
    }
  }
  function purge() {
    try {
      purgeBodies(db, clock);
    } catch {
      console.warn("Verifier body purge failed; retry scheduled");
    }
  }

  const server = serve({ fetch: app.fetch, port: config.port });
  void sync();
  purge();
  setInterval(() => void sync(), 30_000).unref();
  setInterval(purge, 86_400_000).unref();
  return server;
}
