import { useEffect, useState } from "react";
import { createClient, loadConfig, type DashboardClient } from "./client.js";
import { useWallet } from "./hooks.js";
import { Rules } from "./pages/Rules.js";
import { Live } from "./pages/Live.js";
import { short } from "./model.js";
import "./style.css";
export function App() {
  const [client, setClient] = useState<DashboardClient>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState("rules");
  const wallet = useWallet();
  useEffect(() => { void loadConfig().then(c => setClient(createClient(c))).catch(e => setError(e.message)); }, []);
  return <><header><a href="#" className="brand">◈ <span>AgentPay</span></a><nav aria-label="Trang chính"><button className={tab === "rules" ? "active" : ""} onClick={() => setTab("rules")}>Luật người mua</button><button className={tab === "live" ? "active" : ""} onClick={() => setTab("live")}>Theo dõi phiên</button></nav><button className="wallet" onClick={() => void wallet.connect()}>{wallet.account ? short(wallet.account) : "Kết nối ví"}</button></header>
    <main><div className="network"><span className="dot" />{client?.config.local ? "Anvil cục bộ · chain 43113" : "Avalanche Fuji · Testnet"}<span>USDC</span></div>
      {(error || wallet.error) && <p role="alert" className="error">{error || wallet.error}</p>}
      {wallet.account && wallet.chainId !== 43113 && <div role="alert" className="warning">Ví đang ở mạng khác. Chuyển sang Fuji để gửi giao dịch.<button onClick={() => void wallet.connect()}>Chuyển mạng Fuji</button></div>}
      {client && (tab === "rules" ? <Rules client={client} account={wallet.account} enabled={wallet.chainId === 43113} /> : <Live client={client} account={wallet.account} enabled={wallet.chainId === 43113} />)}
      <footer>AgentPay v0.2 · Escrow {client ? short(client.config.escrow) : "…"} · Mỗi giao dịch đều cần ví xác nhận.</footer>
    </main></>;
}
