#!/usr/bin/env bash
# Copy a built game into the website repo and push it.
# Usage: scripts/publish-site.sh <dist-dir> <site-repo-dir> <commit-message> [--no-push]
# Only public/games/zero-day/ is touched, so rebasing onto newer site commits can't conflict
# unless someone else changed that folder.
set -euo pipefail

dist="$1"
site="$2"
message="$3"
push="${4:-}"
target="public/games/zero-day"

if [ ! -f "$dist/index.html" ]; then
  echo "publish-site: no build at $dist" >&2
  exit 1
fi

rm -rf "${site:?}/$target"
mkdir -p "$site/$target"
cp -R "$dist/." "$site/$target/"

cd "$site"
# Set the identity for the repo (not just one command): the rebase below rewrites commits too.
git config user.name "zero-day-deploy"
git config user.email "zero-day-deploy@users.noreply.github.com"

git add -A -- "$target"
if git diff --cached --quiet; then
  echo "publish-site: build unchanged, nothing to deploy"
  exit 0
fi

git commit -q -m "$message"
echo "publish-site: committed $(git rev-parse --short HEAD)"

if [ "$push" = "--no-push" ]; then
  exit 0
fi

for attempt in 1 2 3; do
  if git push -q origin HEAD:master; then
    echo "publish-site: pushed to master"
    exit 0
  fi
  if [ "$attempt" -eq 3 ]; then
    break
  fi
  echo "publish-site: push rejected (attempt $attempt), rebasing onto latest master" >&2
  if ! git pull --rebase -q origin master; then
    git rebase --abort || true
    echo "publish-site: rebase conflict in $target; someone else changed it. Re-run the job after resolving." >&2
    exit 1
  fi
done

echo "publish-site: could not push after 3 attempts" >&2
exit 1
