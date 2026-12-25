# Sham Cash Wallet (MVP / Prototype)

نموذج أولي (MVP) لمحفظة إلكترونية مبني بـ PostgreSQL و Node.js + TypeScript + Express، يركز على سلامة الأرصدة عبر دفتر محاسبي مزدوج (Ledger)، منع تكرار العمليات (Idempotency)، التحقق من الملكية ورمز PIN، وتكامل GitHub Actions لفحص البناء تلقائياً.

> تنبيه: هذا المشروع نموذج تجريبي/تعليمي للعرض والاختبار، وليس نظاماً مالياً جاهزاً للإنتاج دون تراخيص وتدقيق أمني وتشغيلي كامل.

## هيكلة المستودع

- .github/workflows/ci.yml
- .gitignore
- README.md
- docker-compose.yml
- docs/schema.sql
- docs/seed.sql
- backend/Dockerfile
- backend/package.json
- backend/tsconfig.json
- backend/.env.example
- backend/src/db.ts
- backend/src/authService.ts
- backend/src/authMiddleware.ts
- backend/src/qrService.ts
- backend/src/transferService.ts
- backend/src/walletService.ts
- backend/src/server.ts
- backend/tests/wallet.integration.test.ts
- backend/public/index.html

## التشغيل المحلي

cp backend/.env.example backend/.env
docker compose up --build -d
curl http://localhost:3000/health

افتح المتصفح على http://localhost:3000 لتجربة الواجهة التجريبية.
