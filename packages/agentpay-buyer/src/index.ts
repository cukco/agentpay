// Interfaces are frozen in @agentpay/core (types, eip712, hash, api); see INTERFACE_FREEZE.md.
export const COMPONENT = "@agentpay/buyer" as const;
export * from "./buyer.js";
export * from "./store.js";
export * from "./watcher.js";
export { BuyerReceiptError } from "./request.js";
export { BuyerLocalLimitError } from "./precheck.js";
export { BUYER_RULE_ERRORS, BuyerSessionPolicyError, type BuyerRuleError } from "./open.js";
export { BuyerApprovalError, type ApprovalCode } from "./approve/server.js";
