#!/usr/bin/env bash
# Publishes a version of the app as a GitHub release (.github/workflows/release.yml).
#
#   scripts/release.sh check            the changelog has a section for the version in package.json
#   scripts/release.sh publish [X.Y.Z]  tag the commit that set the version and publish the release
#
# publish without a version takes the one in package.json. It finds the commit
# on main where package.json took that version, tags it v<version> and uses that
# version's section of CHANGELOG.md as the notes. A version whose tag already
# exists is skipped, so running it again changes nothing. Needs the full history
# with tags (actions/checkout with fetch-depth: 0), jq, and gh with GH_TOKEN.
# APP_LINE (optional) is the last line of the notes: where to open the app.
set -euo pipefail

mode="${1:-}"
wanted="${2:-}"
out="${GITHUB_OUTPUT:-/dev/null}"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
repo="${GITHUB_REPOSITORY:-$(gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null || echo unknown)}"

fail() { echo "::error::$*"; exit 1; }

current="$(jq -r .version package.json)"
version="${wanted:-$current}"
version="${version#v}"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "\"$version\" is not a version like 1.2.3."
tag="v$version"

# The changelog heading of the version: "## 2.1.2 — 2026-12-01" or
# "## v0.89.1 — 2026-12-01 — a title"; the optional third part names the release.
heading="$(grep -m1 -E "^## v?${version//./\\.}( |$)" CHANGELOG.md || true)"
[ -n "$heading" ] || fail "CHANGELOG.md has no section \"## $version — <date>\". Add one before raising the version."
notes="$(awk -v h="$heading" '
  $0 == h { found = 1; next }
  found && /^## / { exit }
  found { print }
' CHANGELOG.md | sed -e '/./,$!d' | sed -e ':a' -e '/^\n*$/{$d;N;ba' -e '}')"
[ -n "$notes" ] || fail "The section \"$heading\" in CHANGELOG.md is empty."
name="$(printf '%s\n' "$heading" | awk -F ' — ' '{ print $3 }')"
title="$tag${name:+ — $name}"

if [ "$mode" = check ]; then
  echo "CHANGELOG.md has notes for $version (\"$title\")."
  exit 0
fi
[ "$mode" = publish ] || fail "Usage: scripts/release.sh check | publish [version]"

if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  echo "$tag is already tagged; nothing to publish."
  echo "published=false" >> "$out"
  exit 0
fi

# The commit on main where package.json took the version: walking back, the
# oldest of the latest run of commits whose package.json has it.
commit=""
while read -r c; do
  v="$(git show "$c:package.json" 2>/dev/null | jq -r .version 2>/dev/null || true)"
  if [ "$v" = "$version" ]; then commit="$c"; elif [ -n "$commit" ]; then break; fi
done < <(git log --first-parent --format=%H HEAD -- package.json)
[ -n "$commit" ] || fail "package.json on this branch never had version $version."

# Only the highest version becomes the latest release, so publishing a missed
# older version later does not push the newest one down.
highest="$({ git tag -l 'v*'; echo "$tag"; } | sed 's/^v//' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)"
latest=false
[ "$highest" = "$version" ] && latest=true

{
  printf '%s\n\n' "$notes"
  printf 'The details are in [CHANGELOG.md](https://github.com/%s/blob/main/CHANGELOG.md).\n' "$repo"
  if [ -n "${APP_LINE:-}" ]; then printf '\n%s\n' "$APP_LINE"; fi
} > release-notes.md

echo "Publishing $title at ${commit:0:7} (latest: $latest)."
gh release create "$tag" --target "$commit" --title "$title" --notes-file release-notes.md --latest="$latest"
url="https://github.com/$repo/releases/tag/$tag"
echo "published=true" >> "$out"
echo "url=$url" >> "$out"
echo "Published [$title]($url) at \`${commit:0:7}\`." >> "$summary"
