import { AGENTPAY_VERSION, DEPLOYMENTS } from "@agentpay/core";

// Scaffold. Screens (D, H14–H34): buyer rules, alerts, live session timeline. See AgentPay_KeHoach_3Ngay.md §4.
export function App() {
  return (
    <main style={{ fontFamily: "system-ui", padding: 16 }}>
      <h1>AgentPay Dashboard</h1>
      <p>Protocol v{AGENTPAY_VERSION} · Fuji escrow: {DEPLOYMENTS.fuji.escrow}</p>
    </main>
  );
}
