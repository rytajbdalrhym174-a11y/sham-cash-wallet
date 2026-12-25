import { pool } from "./db";
export interface TransferInput { sourceWalletNumber: string; targetWalletNumber: string; currency: "SYP" | "USD"; amount: number; feeAmount?: number; idempotencyKey: string; note?: string; }
export async function executeTransfer(input: TransferInput) {
  const fee = input.feeAmount ?? 0;
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("INVALID_AMOUNT");
  if (!Number.isFinite(fee) || fee < 0) throw new Error("INVALID_FEE");
  if (input.sourceWalletNumber === input.targetWalletNumber) throw new Error("SAME_WALLET");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existingTx = await client.query("SELECT id, reference_no, status FROM transactions WHERE idempotency_key = $1", [input.idempotencyKey]);
    if (existingTx.rowCount && existingTx.rowCount > 0) { await client.query("COMMIT"); return { duplicate: true, transaction: existingTx.rows[0] }; }
    const walletsRes = await client.query("SELECT id, wallet_number, currency, balance, status FROM wallets WHERE wallet_number = ANY($1::text[]) ORDER BY wallet_number ASC FOR UPDATE", [[input.sourceWalletNumber, input.targetWalletNumber]]);
    if (walletsRes.rowCount !== 2) throw new Error("WALLET_NOT_FOUND");
    const sourceWallet = walletsRes.rows.find((w) => w.wallet_number === input.sourceWalletNumber);
    const targetWallet = walletsRes.rows.find((w) => w.wallet_number === input.targetWalletNumber);
    if (!sourceWallet || !targetWallet) throw new Error("WALLET_NOT_FOUND");
    if (sourceWallet.status !== "ACTIVE" || targetWallet.status !== "ACTIVE") throw new Error("WALLET_FROZEN");
    if (sourceWallet.currency !== input.currency || targetWallet.currency !== input.currency) throw new Error("CURRENCY_MISMATCH");
    const totalDebit = Number((input.amount + fee).toFixed(2));
    const sourceBefore = Number(sourceWallet.balance);
    const targetBefore = Number(targetWallet.balance);
    if (sourceBefore < totalDebit) throw new Error("INSUFFICIENT_BALANCE");
    const sourceAfter = Number((sourceBefore - totalDebit).toFixed(2));
    const targetAfter = Number((targetBefore + input.amount).toFixed(2));
    const referenceNo = "SCW-" + Date.now() + "-" + Math.floor(Math.random() * 10000);
    const txRes = await client.query("INSERT INTO transactions (reference_no, idempotency_key, type, status, source_wallet_id, target_wallet_id, currency, amount, fee_amount, note, completed_at) VALUES ($1, $2, 'TRANSFER', 'COMPLETED', $3, $4, $5, $6, $7, $8, NOW()) RETURNING id, reference_no, status, amount, fee_amount, currency, completed_at", [referenceNo, input.idempotencyKey, sourceWallet.id, targetWallet.id, input.currency, input.amount, fee, input.note ?? null]);
    const tx = txRes.rows[0];
    await client.query("UPDATE wallets SET balance = $1, updated_at = NOW() WHERE id = $2", [sourceAfter, sourceWallet.id]);
    await client.query("UPDATE wallets SET balance = $1, updated_at = NOW() WHERE id = $2", [targetAfter, targetWallet.id]);
    await client.query("INSERT INTO ledger_entries (transaction_id, wallet_id, direction, amount, balance_before, balance_after) VALUES ($1, $2, 'DEBIT', $3, $4, $5), ($1, $6, 'CREDIT', $7, $8, $9)", [tx.id, sourceWallet.id, totalDebit, sourceBefore, sourceAfter, targetWallet.id, input.amount, targetBefore, targetAfter]);
    await client.query("COMMIT");
    return { duplicate: false, transaction: tx };
  } catch (err) { await client.query("ROLLBACK"); throw err; } finally { client.release(); }
}
