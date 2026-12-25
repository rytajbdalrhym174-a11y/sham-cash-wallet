import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { pool } from "../src/db";
import { app } from "../src/server";
const RUN_DB_TESTS = process.env.RUN_INTEGRATION_TESTS === "1";
describe.runIf(RUN_DB_TESTS)("Wallet Integration Tests", () => {
  let tokenA = "";
  const walletA = "SCW-SYP-9001"; const walletB = "SCW-SYP-9002";
  const userAId = "aaaa0000-0000-4000-8000-000000000001"; const userBId = "aaaa0000-0000-4000-8000-000000000002";
  const walletAId = "bbbb0000-0000-4000-8000-000000000001"; const walletBId = "bbbb0000-0000-4000-8000-000000000002";
  beforeAll(async () => {
    const passHash = await bcrypt.hash("Pass1234", 10); const pinHash = await bcrypt.hash("1234", 10);
    await pool.query("INSERT INTO users (id, full_name, phone, password_hash, pin_hash, kyc_status, status) VALUES ($1, 'مستخدم اختبار 1', '+963999000001', $3, $4, 'VERIFIED', 'ACTIVE'), ($2, 'مستخدم اختبار 2', '+963999000002', $3, $4, 'VERIFIED', 'ACTIVE') ON CONFLICT (id) DO NOTHING", [userAId, userBId, passHash, pinHash]);
    await pool.query("INSERT INTO wallets (id, user_id, currency, balance, wallet_number, status) VALUES ($1, $2, 'SYP', 100000.00, $3, 'ACTIVE'), ($4, $5, 'SYP', 10000.00, $6, 'ACTIVE') ON CONFLICT (id) DO UPDATE SET balance = EXCLUDED.balance", [walletAId, userAId, walletA, walletBId, userBId, walletB]);
    const loginRes = await request(app).post("/api/v1/auth/login").send({ phone: "+963999000001", password: "Pass1234" });
    expect(loginRes.status).toBe(200); tokenA = loginRes.body.token;
  });
  afterAll(async () => {
    await pool.query("DELETE FROM ledger_entries WHERE wallet_id = ANY($1::uuid[])", [[walletAId, walletBId]]);
    await pool.query("DELETE FROM transactions WHERE source_wallet_id = ANY($1::uuid[]) OR target_wallet_id = ANY($1::uuid[])", [[walletAId, walletBId]]);
    await pool.query("DELETE FROM wallets WHERE id = ANY($1::uuid[])", [[walletAId, walletBId]]);
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [[userAId, userBId]]);
    await pool.end();
  });
  it("rejects unauthorized wallet access", async () => { const res = await request(app).get("/api/v1/wallets/" + walletA); expect(res.status).toBe(401); });
  it("executes transfer once and deduplicates retries", async () => {
    const idemKey = "vitest-idem-" + Date.now();
    const body = { sourceWalletNumber: walletA, targetWalletNumber: walletB, currency: "SYP", amount: 20000, feeAmount: 500, pin: "1234", note: "اختبار تكامل" };
    const first = await request(app).post("/api/v1/transfers").set("Authorization", "Bearer " + tokenA).set("Idempotency-Key", idemKey).send(body);
    expect(first.status).toBe(201); expect(first.body.duplicate).toBe(false);
    const refNo = first.body.transaction.reference_no;
    const retry = await request(app).post("/api/v1/transfers").set("Authorization", "Bearer " + tokenA).set("Idempotency-Key", idemKey).send(body);
    expect(retry.status).toBe(200); expect(retry.body.duplicate).toBe(true);
    const statement = await request(app).get("/api/v1/wallets/" + walletA).set("Authorization", "Bearer " + tokenA);
    expect(statement.status).toBe(200); expect(Number(statement.body.wallet.balance)).toBe(79500);
    const receipt = await request(app).get("/api/v1/transactions/" + refNo + "/receipt").set("Authorization", "Bearer " + tokenA);
    expect(receipt.status).toBe(200); expect(receipt.body.referenceNo).toBe(refNo);
  });
  it("blocks transfer when balance is insufficient", async () => {
    const res = await request(app).post("/api/v1/transfers").set("Authorization", "Bearer " + tokenA).set("Idempotency-Key", "vitest-fail-" + Date.now()).send({ sourceWalletNumber: walletA, targetWalletNumber: walletB, currency: "SYP", amount: 99999999, pin: "1234" });
    expect(res.status).toBe(422); expect(res.body.error).toBe("INSUFFICIENT_BALANCE");
  });
});
