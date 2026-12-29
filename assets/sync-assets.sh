#!/usr/bin/env bash
# Sync canonical black-and-white branding into package public directories and
# regenerate the Tauri application icons.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANDING_SVG="$REPO_ROOT/assets/branding/svg"
LANDING_PUBLIC="$REPO_ROOT/packages/landing/public"
MOBILE_PUBLIC="$REPO_ROOT/packages/apps/cross/tauri/public"

command -v rsvg-convert >/dev/null 2>&1 || {
  echo "rsvg-convert is required; install librsvg" >&2
  exit 1
}

mkdir -p "$LANDING_PUBLIC" "$MOBILE_PUBLIC"

for public_dir in "$LANDING_PUBLIC" "$MOBILE_PUBLIC"; do
  cp "$BRANDING_SVG/logo.svg" "$public_dir/logo.svg"
  cp "$BRANDING_SVG/favicon.svg" "$public_dir/favicon.svg"
  rsvg-convert -w 192 -h 192 -o "$public_dir/icon-192.png" "$BRANDING_SVG/square.svg"
  rsvg-convert -w 512 -h 512 -o "$public_dir/icon-512.png" "$BRANDING_SVG/square.svg"
done

rsvg-convert -w 180 -h 180 -o "$LANDING_PUBLIC/apple-touch-icon.png" "$BRANDING_SVG/square.svg"
rsvg-convert -w 1200 -h 630 -o "$LANDING_PUBLIC/og.png" "$BRANDING_SVG/og.svg"

if command -v magick >/dev/null 2>&1; then
  tmp="$(mktemp "${TMPDIR:-/tmp}/open-pos-favicon.XXXXXX.png")"
  trap 'rm -f "$tmp"' EXIT
  rsvg-convert -w 512 -h 512 -o "$tmp" "$BRANDING_SVG/favicon.svg"
  magick "$tmp" -define icon:auto-resize=16,32,48,64,256 "$LANDING_PUBLIC/favicon.ico"
  cp "$LANDING_PUBLIC/favicon.ico" "$MOBILE_PUBLIC/favicon.ico"
else
  echo "note: 'magick' not found — favicon.ico not generated" >&2
fi

if [[ "${SKIP_TAURI_ICONS:-0}" != "1" ]] && command -v pnpm >/dev/null 2>&1; then
  pnpm --dir "$REPO_ROOT/packages/apps/cross/tauri" exec tauri icon \
    "$BRANDING_SVG/logo.svg" \
    --output "$REPO_ROOT/packages/apps/cross/tauri/src-tauri/icons" \
    --ios-color '#000000'
  echo "regenerated Tauri icons"
fi

echo "synced branding assets into landing and mobile packages"
