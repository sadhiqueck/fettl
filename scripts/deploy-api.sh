#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

cd -- "${1:?Usage: bash scripts/deploy-api.sh /absolute/path/to/fettl [commit]}"
config="${XDG_CONFIG_HOME:-$HOME/.config}/fettl/deploy-api.sh"
[[ -r "$config" ]] || fail "Missing deployment configuration at $config"
source "$config"
declare -F restart_fettl_api >/dev/null || fail "Define restart_fettl_api in $config"
: "${FETTL_HEALTH_URL:?Set FETTL_HEALTH_URL in the deployment configuration}"
: "${FETTL_MIGRATION_DATABASE_URL:?Set FETTL_MIGRATION_DATABASE_URL in the deployment configuration}"
for command_name in git flock node pnpm curl; do
  command -v "$command_name" >/dev/null || fail "Missing command: $command_name"
done

# Use the same lock for GitHub Actions and manual deployments on Oracle.
exec 9>"$(git rev-parse --git-path fettl-api-deploy.lock)"
flock -n 9 || fail "Another Fettl API deployment is running"
[[ "$(git symbolic-ref --short HEAD)" == main ]] || fail "Deploy from a checkout on main"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || fail "The deployment checkout has local changes"

git fetch origin refs/heads/main
main_commit=$(git rev-parse FETCH_HEAD)
revision=${2:-$main_commit}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || fail "Expected a full Git commit SHA"
git merge-base --is-ancestor "$revision" "$main_commit" || fail "Commit is not on origin/main"
git merge-base --is-ancestor HEAD "$revision" || fail "Would move the deployment checkout backward or overwrite server commits"
git -c merge.autostash=false merge --ff-only "$revision"

printf 'Building Fettl API at %s\n' "$revision"
pnpm --filter @fettl/api... install --frozen-lockfile --prod=false
pnpm --filter @fettl/api prisma:generate
pnpm --filter @fettl/api build

printf 'Applying database migrations\n'
DATABASE_URL="$FETTL_MIGRATION_DATABASE_URL" pnpm --filter @fettl/api exec prisma migrate deploy

printf 'Restarting Fettl API\n'
restart_fettl_api
for ((attempt = 1; attempt <= 15; attempt++)); do
  if curl --fail --silent --connect-timeout 2 --max-time 4 "$FETTL_HEALTH_URL" |
    node -e 'try {
      const result = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
      process.exitCode = result.service === "fettl-api" && result.status === "ok" ? 0 : 1;
    } catch {
      process.exitCode = 1;
    }'; then
    printf 'Fettl API is healthy at %s\n' "$revision"
    exit 0
  fi
  sleep 2
done
fail "Fettl API did not become healthy after restart. Check the service logs."
