import { pool } from "./db";
export async function getWalletWithStatement(walletNumber: string, limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const walletRes = await pool.query("SELECT w.id, w.wallet_number, w.currency, w.balance, w.status, w.created_at, u.full_name, u.kyc_status FROM wallets w JOIN users u ON u.id = w.user_id WHERE w.wallet_number = $1", [walletNumber]);
  if (walletRes.rowCount === 0) return null;
  const wallet = walletRes.rows[0];
  const entriesRes = await pool.query("SELECT le.id, le.direction, le.amount, le.balance_before, le.balance_after, le.created_at, t.reference_no, t.type, t.status, t.note FROM ledger_entries le JOIN transactions t ON t.id = le.transaction_id WHERE le.wallet_id = $1 ORDER BY le.created_at DESC LIMIT $2", [wallet.id, safeLimit]);
  return { wallet, statement: entriesRes.rows };
}
export async function findWalletByPhone(phone: string, currency: "SYP" | "USD") {
  const res = await pool.query("SELECT w.wallet_number, w.currency, w.status, u.full_name, u.phone FROM wallets w JOIN users u ON u.id = w.user_id WHERE u.phone = $1 AND w.currency = $2", [phone, currency]);
  if (res.rowCount === 0) return null;
  return res.rows[0];
}
export async function getTransactionReceipt(referenceNo: string, requesterUserId: string) {
  const res = await pool.query("SELECT t.reference_no, t.type, t.status, t.currency, t.amount, t.fee_amount, t.note, t.created_at, t.completed_at, sw.wallet_number AS source_wallet_number, sw.user_id AS source_user_id, su.full_name AS source_name, tw.wallet_number AS target_wallet_number, tw.user_id AS target_user_id, tu.full_name AS target_name FROM transactions t LEFT JOIN wallets sw ON sw.id = t.source_wallet_id LEFT JOIN users su ON su.id = sw.user_id LEFT JOIN wallets tw ON tw.id = t.target_wallet_id LEFT JOIN users tu ON tu.id = tw.user_id WHERE t.reference_no = $1", [referenceNo]);
  if (res.rowCount === 0) return null;
  const tx = res.rows[0];
  const isParty = tx.source_user_id === requesterUserId || tx.target_user_id === requesterUserId;
  if (!isParty) throw new Error("FORBIDDEN_RECEIPT_ACCESS");
  return { referenceNo: tx.reference_no, type: tx.type, status: tx.status, currency: tx.currency, amount: tx.amount, feeAmount: tx.fee_amount, note: tx.note, createdAt: tx.created_at, completedAt: tx.completed_at, from: tx.source_wallet_number ? { walletNumber: tx.source_wallet_number, name: tx.source_name } : null, to: tx.target_wallet_number ? { walletNumber: tx.target_wallet_number, name: tx.target_name } : null };
}
