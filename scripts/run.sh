#!/usr/bin/env bash
# =============================================================================
#  GreenHabitat – project runner
#
#  ./scripts/run.sh                     Run dev (http://localhost:3000, admin /admin)
#  ./scripts/run.sh dev   [-p 3000]     Same as above, choose the port
#  ./scripts/run.sh prod  [-p 3000]     Build + run production on a separate DB (data/greenhabitat-prod.db)
#  ./scripts/run.sh seed                Load sample data (idempotent)
#  ./scripts/run.sh seed-large          Add the large fake dataset (300 products, 400 orders…)
#  ./scripts/run.sh test                Typecheck + lint + integration tests + e2e
#  ./scripts/run.sh prototype [-p 8000] Serve the archived static prototype (archive/prototype)
#  ./scripts/run.sh docker              docker compose up (needs .env.production)
#  ./scripts/run.sh help
#
#  Common options:
#    -p, --port PORT   Port (default 3000; prototype 8000)
#    --db FILE         Use another SQLite file (relative to the repo root), e.g. --db data/demo.db
#    --fresh           Back up the current DB, then create a new one + seed (when the old schema is outdated)
#    --large           Include the large fake dataset when creating a new DB
#    -y, --yes         Answer yes to every prompt
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT/data"

# ---------- Output helpers ----------
if [[ -t 1 ]]; then B=$'\e[1m'; G=$'\e[32m'; Y=$'\e[33m'; R=$'\e[31m'; C=$'\e[36m'; N=$'\e[0m'; else B=; G=; Y=; R=; C=; N=; fi
info() { echo "${C}▸${N} $*"; }
ok()   { echo "${G}✓${N} $*"; }
warn() { echo "${Y}!${N} $*" >&2; }
die()  { echo "${R}✗ $*${N}" >&2; exit 1; }
ask()  { # ask "Question?"  → 0 if confirmed
    [[ "$YES" == 1 ]] && return 0
    [[ -t 0 ]] || return 1
    read -r -p "${Y}?${N} $1 [y/N] " a; [[ "$a" =~ ^[YyCc]$ ]]
}

# ---------- Arguments ----------
CMD="${1:-dev}"; [[ $# -gt 0 ]] && shift
PORT=""; DB=""; FRESH=0; LARGE=0; YES=0
while [[ $# -gt 0 ]]; do
    case "$1" in
        -p|--port) PORT="${2:?Thiếu số cổng}"; shift 2 ;;
        --db) DB="${2:?Thiếu tên file DB}"; shift 2 ;;
        --fresh) FRESH=1; shift ;;
        --large) LARGE=1; shift ;;
        -y|--yes) YES=1; shift ;;
        -h|--help) CMD=help; shift ;;
        *) die "Tuỳ chọn không hợp lệ: $1 (xem ./run.sh help)" ;;
    esac
done

usage() { awk 'NR > 2 && /^# =+/ { exit } NR > 2 { sub(/^# ?/, ""); print }' "$0"; }

# ---------- Environment checks ----------
check_tools() {
    command -v node >/dev/null || die "Chưa cài Node.js (cần ≥ 22.23). Xem https://nodejs.org"
    local major; major="$(node -p 'process.versions.node.split(".")[0]')"
    (( major >= 22 )) || die "Node $(node -v) quá cũ – cần ≥ 22.23"
    if ! command -v pnpm >/dev/null; then
        if command -v corepack >/dev/null; then info "Bật pnpm qua corepack…"; corepack enable >/dev/null 2>&1 || true; fi
        command -v pnpm >/dev/null || die "Chưa có pnpm. Cài: npm i -g pnpm (hoặc corepack enable)"
    fi
    command -v sqlite3 >/dev/null || warn "Không có sqlite3 CLI – bỏ qua bước kiểm tra cấu trúc DB"
}

install_deps() {
    if [[ ! -d "$ROOT/node_modules" || "$ROOT/pnpm-lock.yaml" -nt "$ROOT/node_modules/.modules.yaml" ]]; then
        info "Cài dependencies (pnpm install)…"
        (cd "$ROOT" && pnpm install --frozen-lockfile) || die "pnpm install thất bại"
        ok "Đã cài dependencies"
    fi
}

rand() { if command -v openssl >/dev/null; then openssl rand -hex "$1"; else node -e "console.log(require('crypto').randomBytes($1).toString('hex'))"; fi; }

# Create .env from .env.example if missing (generates PAYLOAD_SECRET + a random admin password)
ensure_env() {
    local env="$ROOT/.env"
    if [[ ! -f "$env" ]]; then
        cp "$ROOT/.env.example" "$env"
        local secret pass; secret="$(rand 32)"; pass="Gh-$(rand 6)"
        sed -i.bak -e "s|^PAYLOAD_SECRET=.*|PAYLOAD_SECRET=$secret|" -e "s|^SEED_ADMIN_PASSWORD=.*|SEED_ADMIN_PASSWORD=$pass|" "$env" && rm -f "$env.bak"
        ok "Đã tạo .env"
        echo "   Tài khoản quản trị: ${B}$(grep '^SEED_ADMIN_EMAIL=' "$env" | cut -d= -f2-)${N} / mật khẩu: ${B}$pass${N}  (lưu trong .env)"
    fi
    # Read .env line by line (macOS bash 3.2 compatible, no eval); variables already set in the environment win
    local line key val
    while IFS= read -r line || [[ -n "$line" ]]; do
        [[ "$line" =~ ^[A-Z_][A-Z0-9_]*= ]] || continue
        key="${line%%=*}"; val="${line#*=}"
        val="${val%$'\r'}"; val="${val#\"}"; val="${val%\"}"; val="${val#\'}"; val="${val%\'}"
        [[ -n "${!key+x}" ]] || export "$key=$val"
    done < "$env"
    [[ -n "${PAYLOAD_SECRET:-}" && "$PAYLOAD_SECRET" != "change-me" ]] || die "PAYLOAD_SECRET trong .env chưa đặt (openssl rand -hex 32)"
    [[ "${SEED_ADMIN_PASSWORD:-}" != "change-me" ]] || warn "SEED_ADMIN_PASSWORD trong .env vẫn là 'change-me' – nên đổi"
}

db_file() { local u="$1"; u="${u#file:}"; [[ "$u" = /* ]] && echo "$u" || echo "$ROOT/${u#./}"; }
has_table() { [[ -f "$1" ]] && [[ "$(sqlite3 "$1" "select count(*) from sqlite_master where type='table' and name='$2'" 2>/dev/null)" == 1 ]]; }
count_rows() { sqlite3 "$1" "select count(*) from $2" 2>/dev/null || echo 0; }

# Prepare the DB for dev mode: the DB is created by Payload dev "push"
prepare_dev_db() {
    local f; f="$(db_file "$DATABASE_URL")"
    if [[ -f "$f" ]] && command -v sqlite3 >/dev/null && ! has_table "$f" payments; then
        warn "DB $(basename "$f") có cấu trúc cũ (trước đợt hoàn thiện 12/2026): thiếu bảng payments, customers, quotes…"
        warn "Nếu chạy tiếp, Payload sẽ hỏi có xóa bảng cũ orders_payments không (mất lịch sử giao dịch cũ)."
        if [[ "$FRESH" == 1 ]] || ask "Sao lưu $(basename "$f") rồi tạo DB mới với dữ liệu mẫu?"; then
            local bak; bak="$f.bak-$(date +%Y%m%d-%H%M%S)"
            mv "$f" "$bak"; rm -f "$f-wal" "$f-shm"
            ok "Đã sao lưu: ${bak#$ROOT/}"
        else
            die "Dừng lại để không làm mất dữ liệu. Chọn một trong:
    ./run.sh dev --fresh          (sao lưu DB cũ, tạo DB mới)
    ./run.sh dev --db demo.db     (dùng file DB khác, giữ nguyên DB cũ)"
        fi
    elif [[ "$FRESH" == 1 && -f "$f" ]]; then
        local bak; bak="$f.bak-$(date +%Y%m%d-%H%M%S)"; mv "$f" "$bak"; rm -f "$f-wal" "$f-shm"; ok "Đã sao lưu: ${bak#$ROOT/}"
    fi
    if [[ ! -f "$f" ]] || [[ "$(count_rows "$f" categories)" == 0 ]]; then
        info "Tạo DB và nạp dữ liệu mẫu…"
        (cd "$ROOT" && pnpm -s seed) >/dev/null 2>&1 || die "Seed thất bại (chạy: pnpm seed để xem lỗi)"
        ok "Đã nạp dữ liệu mẫu (6 danh mục, 18 SP, 6 dự án, mã GREEN5)"
        if [[ "$LARGE" == 1 ]]; then run_seed_large; fi
    fi
}

run_seed_large() {
    info "Nạp dữ liệu giả cỡ lớn…"
    (cd "$ROOT" && pnpm -s seed:large) | grep -E "seed:large\]" | sed 's/.*\[seed:large\] /   /' || die "seed:large thất bại"
}

port_free() { ! (command -v lsof >/dev/null && lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1); }
pick_port() {
    local p="${PORT:-$1}"
    if ! port_free "$p"; then
        [[ -n "$PORT" ]] && die "Cổng $p đang bận (lsof -iTCP:$p -sTCP:LISTEN)"
        local q=$p; while ! port_free "$q"; do q=$((q + 1)); done
        warn "Cổng $p đang bận – dùng cổng $q"; p=$q
    fi
    PORT="$p"
}

banner() {
    echo
    echo "  ${B}GreenHabitat${N} – $1"
    echo "  Website : ${C}http://localhost:$PORT${N}"
    [[ "$1" != prototype* ]] && echo "  Quản trị: ${C}http://localhost:$PORT/admin${N}  (${SEED_ADMIN_EMAIL:-xem .env})"
    echo "  Dừng    : Ctrl+C"
    echo
}

# ---------- Commands ----------
cmd_dev() {
    check_tools; install_deps; ensure_env
    [[ -n "$DB" ]] && export DATABASE_URL="file:./${DB#./}"
    prepare_dev_db
    pick_port 3000
    # Payment return URLs are built from NEXT_PUBLIC_SITE_URL ⇒ it must match the running port
    export NEXT_PUBLIC_SITE_URL="http://localhost:$PORT"
    banner "chế độ phát triển"
    cd "$ROOT" && exec env NODE_OPTIONS=--no-deprecation ./node_modules/.bin/next dev -p "$PORT"
}

cmd_prod() {
    check_tools; install_deps; ensure_env
    pick_port 3000
    export NODE_ENV=production NEXT_PUBLIC_SITE_URL="http://localhost:$PORT"
    # Production uses migrations ⇒ separate DB, never shared with the dev DB (created by push)
    # Absolute path: the standalone server runs from .next/standalone
    local f; f="$(db_file "file:./${DB:-data/greenhabitat-prod.db}")"
    export DATABASE_URL="file:$f" MEDIA_DIR="${MEDIA_DIR:-$ROOT/data/media}"
    if [[ "$FRESH" == 1 && -f "$f" ]]; then mv "$f" "$f.bak-$(date +%Y%m%d-%H%M%S)"; rm -f "$f-wal" "$f-shm"; fi
    info "Chạy migration (${DATABASE_URL})…"
    (cd "$ROOT" && NODE_OPTIONS=--no-deprecation ./node_modules/.bin/payload migrate) >/dev/null || die "Migration thất bại (chạy: pnpm payload migrate)"
    if [[ "$(count_rows "$f" categories)" == 0 ]]; then
        info "DB trống – nạp dữ liệu mẫu…"; (cd "$ROOT" && pnpm -s seed) >/dev/null 2>&1 || die "Seed thất bại"
        if [[ "$LARGE" == 1 ]]; then ALLOW_FAKE_DATA=1 run_seed_large; fi
    fi
    info "Build production (mất khoảng 30–60 giây)…"
    (cd "$ROOT" && pnpm -s build > "$ROOT/.next-build.log" 2>&1) || { tail -30 "$ROOT/.next-build.log"; die "Build thất bại – log: .next-build.log"; }
    # output: 'standalone' ⇒ run server.js like Docker; static assets must be copied next to the server
    rm -rf "$ROOT/.next/standalone/public" "$ROOT/.next/standalone/.next/static"
    [[ -d "$ROOT/public" ]] && cp -R "$ROOT/public" "$ROOT/.next/standalone/public"
    cp -R "$ROOT/.next/static" "$ROOT/.next/standalone/.next/static"
    ok "Build xong"
    [[ "${PAYMENT_MOCK:-}" == 1 ]] || warn "Production: cổng VNPAY/MoMo/ZaloPay chưa có khóa sẽ bị ẩn (đặt PAYMENT_MOCK=1 trong .env để dùng cổng mô phỏng)"
    banner "production"
    cd "$ROOT/.next/standalone" && exec env PORT="$PORT" HOSTNAME=127.0.0.1 NODE_OPTIONS=--no-deprecation node server.js
}

cmd_seed()       { check_tools; install_deps; ensure_env; [[ -n "$DB" ]] && export DATABASE_URL="file:./${DB#./}"; prepare_dev_db; (cd "$ROOT" && pnpm -s seed) >/dev/null 2>&1 && ok "Seed xong (${DATABASE_URL})"; }
cmd_seed_large() { check_tools; install_deps; ensure_env; [[ -n "$DB" ]] && export DATABASE_URL="file:./${DB#./}"; prepare_dev_db; run_seed_large; ok "Xong (${DATABASE_URL})"; }

cmd_test() {
    check_tools; install_deps; ensure_env
    # Next allows only 1 dev server per folder: check BEFORE running vitest (vitest workers are also node processes in the repo)
    local e2e=1
    if ! port_free 3301 || (command -v lsof >/dev/null && lsof -a -d cwd -c node -Fn 2>/dev/null | grep -qx "n$ROOT"); then e2e=0; fi
    cd "$ROOT"
    info "Typecheck…";      ./node_modules/.bin/tsc --noEmit -p . && ok "tsc"
    info "Lint…";           ./node_modules/.bin/eslint src tests >/dev/null && ok "eslint"
    info "Test tích hợp…";  NODE_OPTIONS=--no-deprecation ./node_modules/.bin/vitest run --config ./vitest.config.mts
    if [[ "$e2e" == 1 ]]; then
        info "Test e2e (Playwright, desktop + mobile)…"; pnpm -s test:e2e
    else
        warn "Có server Next khác đang chạy trong thư mục dự án – e2e cần dừng nó trước (Next chỉ cho 1 dev server mỗi thư mục). Bỏ qua e2e."
    fi
    ok "Hoàn tất"
}

cmd_prototype() {
    command -v python3 >/dev/null || die "Cần python3 để chạy server tĩnh"
    pick_port 8000
    banner "prototype tĩnh (giai đoạn 1)"
    cd "$ROOT/archive/prototype" && exec python3 -m http.server "$PORT" --bind 127.0.0.1
}

cmd_docker() {
    command -v docker >/dev/null || die "Chưa cài Docker"
    docker info >/dev/null 2>&1 || die "Docker daemon chưa chạy (mở Docker Desktop)"
    [[ -f "$ROOT/.env.production" ]] || die "Thiếu .env.production – tạo từ .env.example (xem docs/deployment.md)"
    cd "$ROOT" && exec docker compose up --build
}

case "$CMD" in
    dev) cmd_dev ;;
    prod|production|start) cmd_prod ;;
    seed) cmd_seed ;;
    seed-large|seed:large) cmd_seed_large ;;
    test) cmd_test ;;
    prototype|proto) cmd_prototype ;;
    docker) cmd_docker ;;
    help|-h|--help) usage ;;
    *) usage; die "Lệnh không hợp lệ: $CMD" ;;
esac
