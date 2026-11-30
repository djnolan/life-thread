#!/usr/bin/env bash
# Usage: publish-pages.sh <src-dir|""> <target-path|""> <commit-message>
#   target "" = site root (preview/ is kept). src "" = delete the target.
set -euo pipefail
SRC="$1"; TARGET="$2"; MSG="$3"
WT="$(mktemp -d)"
REPO="$PWD"
trap 'cd "$REPO"; git worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

if git fetch --depth 1 origin gh-pages 2>/dev/null; then
  git worktree add --detach "$WT" FETCH_HEAD
else
  git worktree add --detach "$WT"
  (cd "$WT" && git checkout -q --orphan gh-pages-new && git rm -rfq . && git clean -fdxq)
fi

cd "$WT"
if [ -z "$TARGET" ]; then
  find . -mindepth 1 -maxdepth 1 ! -name .git ! -name preview -exec rm -rf {} +
  cp -R "$REPO/$SRC/." .
else
  rm -rf "$TARGET"
  if [ -n "$SRC" ]; then
    mkdir -p "$TARGET"
    cp -R "$REPO/$SRC/." "$TARGET/"
  fi
fi

touch .nojekyll

# Index of previews.
mkdir -p preview
{
  echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  echo '<title>Previews</title><style>body{font:15px system-ui,sans-serif;margin:40px auto;max-width:560px;padding:0 16px}li{margin:6px 0}</style>'
  echo '<h1>Branch previews</h1><p><a href="../">main</a></p><ul>'
  for d in preview/*/; do
    [ -d "$d" ] || continue
    n="$(basename "$d")"
    echo "<li><a href=\"./$n/\">$n</a></li>"
  done
  echo '</ul>'
} > preview/index.html

# Until main has been published, point the root at the preview list.
if [ ! -f index.html ]; then
  echo '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=./preview/"><a href="./preview/">Previews</a>' > index.html
fi

git add -A
if git diff --cached --quiet; then
  echo "Nothing to publish."
  exit 0
fi
git commit -qm "$MSG"
for i in 1 2 3 4; do
  if git push origin HEAD:refs/heads/gh-pages; then exit 0; fi
  sleep $((i * 3))
  git pull --rebase origin gh-pages
done
exit 1
