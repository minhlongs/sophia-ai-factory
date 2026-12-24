# Sophia AI Factory — Deploy Verification (GitHub Actions CI/CD Doctrine)

> **AUTHORITATIVE for Sophia AI Factory deploy verification.** Subagents and operators MUST complete this sequence before reporting GREEN.

## Stack & Pipeline Reality

- **Target:** Cloudflare Workers (OpenNext `.open-next/worker.js`), D1 `sophia-raas-db` (`DB`), R2 `sophia-ai-factory-opennext-cache` (`NEXT_INC_CACHE_R2_BUCKET`).
- **Canonical Pipeline:** `.github/workflows/deploy.yml` on push to `main` or manual `workflow_dispatch`.
- **Local Deploy:** Disabled by default. Break-glass emergency only: `EMERGENCY_CF_DIRECT=1 npm run deploy:full`.
- **Pre-Deploy Gate:** Run `type-check`, `lint`, `check:boundaries`, `i18n:validate`, and `test` before pushing to `main`. Deploying on a tracked broken base requires `WARNING: deploying on known-broken base: <issue-reference>` in the commit message.

## Mandatory Post-Deploy Verify Sequence

```bash
# Canonical Worker URL (custom domain: https://aff.mekongmind.com)
PROD_URL="https://sophia-ai-factory.minhlong-rice.workers.dev"

# 1. Confirm GitHub Actions deploy.yml succeeded
gh run watch || gh run list --workflow=deploy.yml

# 2. Verify bit-for-bit SHA match + root HTTP 200 (fails closed on mismatch)
PROD_URL="$PROD_URL" bash apps/sophia-ai-factory/scripts/verify-production-deploy.sh

# 3. Probe critical routes (/api/health → 200, /login → 307|200, /vi/login → 200)
for p in /api/health /login /vi/login; do
  printf "%s → %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' "${PROD_URL}${p}")"
done

# 4. Run automated post-deploy smoke suite
cd apps/sophia-ai-factory
node scripts/post-deploy-smoke.mjs "$PROD_URL" "$(git rev-parse --short=8 HEAD)"
```

## Required Report Format

```markdown
## Verification Report — CI/CD Production Deploy
- Quality Gate: ✅ Stage 1 passed (type-check, lint, layer boundaries, i18n, vitest)
- CI/CD Run: ✅ GitHub Actions deploy.yml completed successfully
- Migrations: ✅ D1 delta migrations applied (sophia-raas-db)
- Edge Deploy: ✅ Cloudflare Workers deployed via opennextjs-cloudflare
- Live SHA Match: ✅ /api/version shortSha == <commit_short_sha> bit-for-bit
- Production Health: ✅ /api/health → 200, /login → 307, /vi/login → 200
- Deploy verified: <ISO timestamp>
```

**Sai dòng "Live SHA Match" = chưa verify deploy thực sự.**

## Rollback

```bash
cd apps/sophia-ai-factory
npx wrangler rollback --name sophia-ai-factory --message "Emergency rollback" --yes
# Or revert on main and push to trigger deploy.yml:
git revert HEAD -m 1 && git push origin main
```

## Anti-Patterns

- Direct local deploy without `EMERGENCY_CF_DIRECT=1`.
- Treating HTTP 200 as proof without bit-for-bit `/api/version` `shortSha` parity.
- Claiming "Vercel auto-deployed" (production is Cloudflare Workers).
