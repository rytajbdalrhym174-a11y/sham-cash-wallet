import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "./authService";
export interface AuthenticatedRequest extends Request { user?: { sub: string; phone: string; kyc: string }; }
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.header("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return res.status(401).json({ error: "UNAUTHORIZED" });
  const token = authHeader.slice("Bearer ".length).trim();
  try { req.user = verifyAccessToken(token); return next(); }
  catch { return res.status(401).json({ error: "INVALID_OR_EXPIRED_TOKEN" }); }
}
