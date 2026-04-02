#!/bin/bash
set -euo pipefail

# Must be run from app root (where src/ exists)
if [[ ! -d "src/app/services" ]]; then
  echo "ERROR: src/app/services not found. Run this from the app root."
  exit 1
fi

# Prefer git mv if we're in a git repo
use_git_mv=false
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  use_git_mv=true
fi

mv_file() {
  local from="$1"
  local to="$2"
  if [[ ! -f "$from" ]]; then
    echo "WARN: missing file: $from"
    return 0
  fi
  if [[ -f "$to" ]]; then
    echo "SKIP (exists): $to"
    return 0
  fi
  if [[ "$use_git_mv" == "true" ]]; then
    git mv "$from" "$to"
  else
    mv "$from" "$to"
  fi
  echo "RENAMED: $from -> $to"
}

# Only touch TypeScript under src/app
TS_FILES=$(find src/app -type f -name "*.ts" -print)

echo "Scanning src/app/services for *.ts files to rename..."

for oldPath in src/app/services/*.ts; do
  base="$(basename "$oldPath")"

  # Skip specs
  if [[ "$base" == *.spec.ts ]]; then
    continue
  fi

  # Skip already renamed services
  if [[ "$base" == *.service.ts ]]; then
    continue
  fi

  name="${base%.ts}"                 # e.g. "supabase"
  newBase="${name}.service.ts"       # e.g. "supabase.service.ts"
  newPath="src/app/services/${newBase}"

  # Detect exported class name from the file contents: export class X
  className="$(grep -Eo 'export[[:space:]]+class[[:space:]]+[A-Za-z0-9_]+' "$oldPath" | awk '{print $3}' | head -n 1 || true)"

  # 1) Rename the service file
  mv_file "$oldPath" "$newPath"

  # 2) Rename its spec if it exists
  if [[ -f "src/app/services/${name}.spec.ts" ]]; then
    mv_file "src/app/services/${name}.spec.ts" "src/app/services/${name}.service.spec.ts"
  fi

  # 3) Update import paths everywhere under src/app
  # Replace /services/<name>' or /services/<name>" with /services/<name>.service
  perl -pi -e "s|(\\/services\\/${name})(['\"])|\\/services\\/${name}.service\$2|g" $TS_FILES

  # 4) Rename class -> ClassService (only if we found an exported class)
  if [[ -n "$className" ]]; then
    newClassName="${className}Service"
    perl -pi -e "s/\\bexport\\s+class\\s+${className}\\b/export class ${newClassName}/g" "$newPath"
    perl -pi -e "s/\\b${className}\\b/${newClassName}/g" $TS_FILES
  else
    echo "WARN: No 'export class ...' found in $newPath (file renamed, imports updated; class rename skipped)."
  fi

done

echo ""
echo "DONE ✅ Renamed services to *.service.ts and updated imports/classes under src/app."
echo "Next: run 'ionic serve' (or 'npm test' if you use tests)."
if [[ "$use_git_mv" == "true" ]]; then
  echo "Review with: git status && git diff"
fi
