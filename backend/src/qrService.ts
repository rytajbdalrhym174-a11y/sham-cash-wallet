export interface WalletQrPayload { app: "SCW"; version: 1; walletNumber: string; currency: "SYP" | "USD"; defaultAmount?: number; }
export function buildQrPayload(walletNumber: string, currency: "SYP" | "USD", defaultAmount?: number): string {
  const payload: WalletQrPayload = { app: "SCW", version: 1, walletNumber, currency, ...(defaultAmount && defaultAmount > 0 ? { defaultAmount } : {}) };
  return JSON.stringify(payload);
}
export function parseQrPayload(raw: string): WalletQrPayload {
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error("INVALID_QR_DATA"); }
  if (data?.app !== "SCW" || data?.version !== 1 || typeof data?.walletNumber !== "string" || (data?.currency !== "SYP" && data?.currency !== "USD")) throw new Error("INVALID_QR_DATA");
  return data as WalletQrPayload;
}
