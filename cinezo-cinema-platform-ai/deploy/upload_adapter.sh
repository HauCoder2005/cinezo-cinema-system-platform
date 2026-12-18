#!/usr/bin/env bash
set -euo pipefail
adapter_dir="${CINEZO_ASSISTANT_UPLOAD_ADAPTER_DIR:-$HOME/cinezo-models/2026-12-15-qwen35-4b-first-turn-lora/checkpoint-145}"
verification_dir="$(mktemp -d)"
trap 'rm -rf "$verification_dir"' EXIT
for artifact in adapter_model.safetensors adapter_config.json; do
    sha256sum "$adapter_dir/$artifact" | awk -v name="$artifact" '{print $1 "  " name}' >> "$verification_dir/SHA256SUMS"
    modal volume put cinezo-adapters "$adapter_dir/$artifact" "/checkpoint-145/$artifact"
    modal volume get cinezo-adapters "/checkpoint-145/$artifact" "$verification_dir/$artifact"
done
(cd "$verification_dir" && sha256sum --check SHA256SUMS)
