#!/usr/bin/env bash
# Assemble the Firebase Hosting folder: hub at /, Zero Day at /zero-day/, Firewall at /firewall/.
# Run after all apps are built. Output goes to hosting/ (git-ignored).
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/hosting"

for dist in apps/hub/dist apps/zero-day/dist apps/firewall/dist; do
  if [ ! -f "$root/$dist/index.html" ]; then
    echo "assemble-hosting: no build at $dist" >&2
    exit 1
  fi
done

rm -rf "$out"
mkdir -p "$out/zero-day" "$out/firewall"
cp -R "$root/apps/hub/dist/." "$out/"
cp -R "$root/apps/zero-day/dist/." "$out/zero-day/"
cp -R "$root/apps/firewall/dist/." "$out/firewall/"
echo "assemble-hosting: wrote $out"
