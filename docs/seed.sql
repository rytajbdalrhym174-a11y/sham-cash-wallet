-- بيانات تجريبية (للتطوير والاختبار فقط - لا تُستخدم في الإنتاج)
BEGIN;

INSERT INTO users (id, full_name, phone, password_hash, pin_hash, kyc_status, status)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'أحمد المحمد',   '+963944111001', '$2a$10$EspPytfqq.dXCus9/1z0XeoTmjqEcwzmzcJ.w3czcil2L5Lu78jOu', '$2a$10$6Pgm75u03RpFLWMZ79iTcul5VWCcfpq8GtpTovmprEHoNvS4Be8Qu', 'VERIFIED', 'ACTIVE'),
  ('22222222-2222-4222-8222-222222222222', 'سارة الحسن',    '+963944111002', '$2a$10$EspPytfqq.dXCus9/1z0XeoTmjqEcwzmzcJ.w3czcil2L5Lu78jOu', '$2a$10$6Pgm75u03RpFLWMZ79iTcul5VWCcfpq8GtpTovmprEHoNvS4Be8Qu', 'VERIFIED', 'ACTIVE'),
  ('33333333-3333-4333-8333-333333333333', 'متجر الشام',    '+963944111003', '$2a$10$EspPytfqq.dXCus9/1z0XeoTmjqEcwzmzcJ.w3czcil2L5Lu78jOu', '$2a$10$6Pgm75u03RpFLWMZ79iTcul5VWCcfpq8GtpTovmprEHoNvS4Be8Qu', 'VERIFIED', 'ACTIVE')
ON CONFLICT (phone) DO NOTHING;

INSERT INTO wallets (id, user_id, currency, balance, wallet_number, status)
VALUES
  ('aaaa1111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'SYP', 500000.00, 'SCW-SYP-1001', 'ACTIVE'),
  ('aaaa1112-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'USD',    250.00, 'SCW-USD-1001', 'ACTIVE'),
  ('aaaa2222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'SYP', 120000.00, 'SCW-SYP-1002', 'ACTIVE'),
  ('aaaa3333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'SYP',      0.00, 'SCW-SYP-1003', 'ACTIVE')
ON CONFLICT (wallet_number) DO NOTHING;

INSERT INTO transactions (
  id, reference_no, idempotency_key, type, status,
  source_wallet_id, target_wallet_id, currency, amount, fee_amount, note, completed_at
)
VALUES (
  '99991111-1111-4111-8111-111111111111',
  'SCW-SEED-0001',
  'seed-deposit-syp-1001',
  'DEPOSIT',
  'COMPLETED',
  NULL,
  'aaaa1111-1111-4111-8111-111111111111',
  'SYP',
  500000.00,
  0.00,
  'رصيد افتتاحي تجريبي',
  NOW()
)
ON CONFLICT (idempotency_key) DO NOTHING;

INSERT INTO ledger_entries (
  id, transaction_id, wallet_id, direction, amount, balance_before, balance_after
)
VALUES (
  '88881111-1111-4111-8111-111111111111',
  '99991111-1111-4111-8111-111111111111',
  'aaaa1111-1111-4111-8111-111111111111',
  'CREDIT',
  500000.00,
  0.00,
  500000.00
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
