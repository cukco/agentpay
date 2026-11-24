#!/usr/bin/env node
// Claude Code PreToolUse hook (Bash | PowerShell): refuses shell commands that touch the AgentPay agent key.
// The key in ~/.agentpay/agent-wallet.key can move USDC directly, outside the Escrow rules, so a prompt-injected
// agent must not be able to print or copy it. The MCP server reads the file itself and keeps working.
// Read/Edit/Grep are blocked separately by the `Read(~/.agentpay/**)` deny rules in settings.json.
const KEY_REFS = [
  /\.agentpay(?![\w-])/i,                  // the key directory, whatever follows it (/ \ ; ) | quote, end)
  /agent-wallet\.key/i,                    // the key file name
  /AGENTPAY_(AGENT_KEY|KEYSTORE)/i,        // env vars that carry the key or its keystore
  /BUYER_AUTO_PRIVATE_KEY/i,               // fallback agent key in the team .env
];

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", c => { input += c; });
process.stdin.on("end", () => {
  let command = "";
  try { command = String(JSON.parse(input)?.tool_input?.command ?? ""); } catch { return; }
  if (!KEY_REFS.some(re => re.test(command))) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason:
        "AgentPay: lệnh này chạm vào khóa ví agent (~/.agentpay). Khóa chỉ dành cho MCP server, agent không được đọc hay chép nó.",
    },
  }));
});
