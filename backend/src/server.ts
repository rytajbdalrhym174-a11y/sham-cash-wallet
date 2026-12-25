import express from "express";
import path from "path";
import "dotenv/config";
import { pool } from "./db";
import { loginWithPhone, verifyUserPin } from "./authService";
import { requireAuth, AuthenticatedRequest } from "./authMiddleware";
import { executeTransfer } from "./transferService";
import { getWalletWithStatement, findWalletByPhone, getTransactionReceipt } from "./walletService";
import { buildQrPayload, parseQrPayload } from "./qrService";
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));
app.get("/health", (_req, res) => { res.json({ status: "ok" }); });
app.post("/api/v1/auth/login", async (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) return res.status(400).json({ error: "PHONE_AND_PASSWORD_REQUIRED" });
    const session = await loginWithPhone(String(phone), String(password));
    return res.json(session);
  } catch (err: any) { const code = err?.message ?? "LOGIN_FAILED"; return res.status(code === "USER_FROZEN" ? 423 : 401).json({ error: code }); }
});
app.get("/api/v1/wallets/lookup", requireAuth, async (req, res) => {
  const phone = String(req.query.phone ?? "").trim();
  const currency = String(req.query.currency ?? "SYP").toUpperCase() as "SYP" | "USD";
  if (!phone || (currency !== "SYP" && currency !== "USD")) return res.status(400).json({ error: "PHONE_AND_VALID_CURRENCY_REQUIRED" });
  try { const recipient = await findWalletByPhone(phone, currency); if (!recipient) return res.status(404).json({ error: "RECIPIENT_NOT_FOUND" }); return res.json(recipient); }
  catch { return res.status(500).json({ error: "LOOKUP_FAILED" }); }
});
app.get("/api/v1/wallets/:number/qr", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const ownerRes = await pool.query("SELECT user_id, currency FROM wallets WHERE wallet_number = $1", [req.params.number]);
    if (ownerRes.rowCount === 0) return res.status(404).json({ error: "WALLET_NOT_FOUND" });
    if (ownerRes.rows[0].user_id !== req.user!.sub) return res.status(403).json({ error: "FORBIDDEN_WALLET_ACCESS" });
    const qrPayload = buildQrPayload(req.params.number, ownerRes.rows[0].currency, req.query.amount ? Number(req.query.amount) : undefined);
    return res.json({ qrPayload });
  } catch { return res.status(500).json({ error: "FAILED_TO_BUILD_QR" }); }
});
app.post("/api/v1/qr/parse", requireAuth, (req, res) => {
  try { return res.json(parseQrPayload(String(req.body?.qrPayload ?? ""))); }
  catch (err: any) { return res.status(400).json({ error: err?.message ?? "INVALID_QR_DATA" }); }
});
app.post("/api/v1/transfers", requireAuth, async (req: AuthenticatedRequest, res) => {
  const idempotencyKey = req.header("Idempotency-Key");
  if (!idempotencyKey) return res.status(400).json({ error: "Idempotency-Key header is required" });
  try {
    const userId = req.user!.sub;
    const { sourceWalletNumber, targetWalletNumber, currency, amount, feeAmount, note, pin } = req.body;
    const ownerRes = await pool.query("SELECT user_id FROM wallets WHERE wallet_number = $1", [sourceWalletNumber]);
    if (ownerRes.rowCount === 0) return res.status(404).json({ error: "WALLET_NOT_FOUND" });
    if (ownerRes.rows[0].user_id !== userId) return res.status(403).json({ error: "FORBIDDEN_WALLET_ACCESS" });
    await verifyUserPin(userId, String(pin ?? ""));
    const result = await executeTransfer({ sourceWalletNumber, targetWalletNumber, currency, amount: Number(amount), feeAmount: feeAmount !== undefined ? Number(feeAmount) : 0, idempotencyKey, note });
    return res.status(result.duplicate ? 200 : 201).json(result);
  } catch (err: any) {
    const code = err?.message ?? "TRANSFER_FAILED";
    const statusMap: Record<string, number> = { INVALID_PIN_FORMAT: 400, PIN_NOT_SET: 400, INVALID_PIN: 403, INVALID_AMOUNT: 400, INVALID_FEE: 400, SAME_WALLET: 400, WALLET_NOT_FOUND: 404, WALLET_FROZEN: 423, CURRENCY_MISMATCH: 409, INSUFFICIENT_BALANCE: 422 };
    return res.status(statusMap[code] ?? 500).json({ error: code });
  }
});
app.get("/api/v1/wallets/:number", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const ownerRes = await pool.query("SELECT user_id FROM wallets WHERE wallet_number = $1", [req.params.number]);
    if (ownerRes.rowCount === 0) return res.status(404).json({ error: "WALLET_NOT_FOUND" });
    if (ownerRes.rows[0].user_id !== req.user!.sub) return res.status(403).json({ error: "FORBIDDEN_WALLET_ACCESS" });
    return res.json(await getWalletWithStatement(req.params.number, req.query.limit ? Number(req.query.limit) : 20));
  } catch { return res.status(500).json({ error: "FAILED_TO_FETCH_WALLET" }); }
});
app.get("/api/v1/transactions/:referenceNo/receipt", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const receipt = await getTransactionReceipt(req.params.referenceNo, req.user!.sub);
    if (!receipt) return res.status(404).json({ error: "TRANSACTION_NOT_FOUND" });
    return res.json(receipt);
  } catch (err: any) { if (err?.message === "FORBIDDEN_RECEIPT_ACCESS") return res.status(403).json({ error: "FORBIDDEN_RECEIPT_ACCESS" }); return res.status(500).json({ error: "FAILED_TO_FETCH_RECEIPT" }); }
});
export { app };
if (require.main === module) { const port = Number(process.env.PORT ?? 3000); app.listen(port, () => { console.log("Wallet API running on port " + port); }); }
