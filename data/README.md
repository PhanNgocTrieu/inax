# data/

Local runtime data – **not committed** (see `.gitignore`).

| Path | Content |
|---|---|
| `greenhabitat.db` | SQLite database for `pnpm dev` (created by `pnpm seed` / `./scripts/run.sh`) |
| `greenhabitat-prod.db` | Database used by `./scripts/run.sh prod` (migrations) |
| `e2e.db` | Throwaway database for Playwright e2e runs |
| `media/` | Images uploaded through the admin panel (`MEDIA_DIR`) |
| `*.db.bak-*` | Backups made by `./scripts/run.sh --fresh` |

In production (Docker) the same layout lives in the `/data` volume.
