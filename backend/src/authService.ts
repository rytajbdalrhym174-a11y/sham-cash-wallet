import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "./db";
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";
export async function loginWithPhone(phone: string, password: string) {
  const res = await pool.query("SELECT id, full_name, phone, password_hash, status, kyc_status FROM users WHERE phone = $1", [phone]);
  if (res.rowCount === 0) throw new Error("INVALID_CREDENTIALS");
  const user = res.rows[0];
  if (user.status !== "ACTIVE") throw new Error("USER_FROZEN");
  const isBcrypt = user.password_hash.startsWith("$2a$") || user.password_hash.startsWith("$2b$");
  const valid = isBcrypt ? await bcrypt.compare(password, user.password_hash) : false;
  if (!valid) throw new Error("INVALID_CREDENTIALS");
  const token = jwt.sign({ sub: user.id, phone: user.phone, kyc: user.kyc_status }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] });
  return { token, user: { id: user.id, fullName: user.full_name, phone: user.phone, kycStatus: user.kyc_status } };
}
export async function verifyUserPin(userId: string, pin: string) {
  if (!pin || !/^\d{4,6}$/.test(pin)) throw new Error("INVALID_PIN_FORMAT");
  const res = await pool.query("SELECT pin_hash FROM users WHERE id = $1", [userId]);
  if (res.rowCount === 0 || !res.rows[0].pin_hash) throw new Error("PIN_NOT_SET");
  const pinHash: string = res.rows[0].pin_hash;
  const isBcrypt = pinHash.startsWith("$2a$") || pinHash.startsWith("$2b$");
  const ok = isBcrypt ? await bcrypt.compare(pin, pinHash) : false;
  if (!ok) throw new Error("INVALID_PIN");
}
export function verifyAccessToken(token: string) {
  return jwt.verify(token, JWT_SECRET) as { sub: string; phone: string; kyc: string };
}
