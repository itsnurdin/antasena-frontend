#!/bin/sh
set -eu

: "${BACKEND_CHECKOUT:?Pinned Antasena backend checkout required}"
backend_sha=b8a310b69a93a9d0038a564c8653c87cf1bb56cb
local_dir="$(dirname "$0")/../src/test/contract"
source_dir=tests/fixtures/contract
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git -C "$BACKEND_CHECKOUT" cat-file -e "$backend_sha:$source_dir"
git -C "$BACKEND_CHECKOUT" ls-tree --name-only "$backend_sha:$source_dir" > "$tmp/files"
grep -Eq '[.]json$' "$tmp/files"
while IFS= read -r name; do
    case "$name" in
        *.json)
            git -C "$BACKEND_CHECKOUT" show "$backend_sha:$source_dir/$name" > "$tmp/fixture"
            if ! cmp -s "$tmp/fixture" "$local_dir/$name"; then
                echo "Contract fixture missing or different: $name" >&2
                exit 1
            fi
            ;;
    esac
done < "$tmp/files"
for file in "$local_dir"/*.json; do
    if ! grep -Fxq "$(basename "$file")" "$tmp/files"; then
        echo "Contract fixture absent from pinned source: $(basename "$file")" >&2
        exit 1
    fi
done
echo "Contract fixture parity passed at $backend_sha"
