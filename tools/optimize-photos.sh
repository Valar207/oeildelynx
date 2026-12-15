#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then
  printf 'Usage: %s <project-photo-folder>\n' "$0" >&2
  exit 2
fi

source_dir="photos/$1"
web_dir="$source_dir/web"

if [ ! -d "$source_dir" ]; then
  printf 'Photo folder not found: %s\n' "$source_dir" >&2
  exit 1
fi

mkdir -p "$web_dir"
count=0

for source in "$source_dir"/*; do
  [ -f "$source" ] || continue
  filename=${source##*/}
  stem=${filename%.*}
  case "$filename" in
    *.jpg|*.jpeg|*.JPG|*.JPEG)
      output="$web_dir/$filename"
      ;;
    *.heic|*.HEIC|*.heif|*.HEIF)
      # Skip HEIC when a JPEG with the same name already exists, to avoid overwriting its web copy.
      if [ -f "$source_dir/$stem.jpg" ] || [ -f "$source_dir/$stem.JPG" ]; then
        continue
      fi
      output="$web_dir/$stem.jpg"
      ;;
    *)
      continue
      ;;
  esac
  sips -s format jpeg -s formatOptions 82 -Z 2560 "$source" --out "$output" >/dev/null
  count=$((count + 1))
done

printf 'Generated %s web images in %s\n' "$count" "$web_dir"
