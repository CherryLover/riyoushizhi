#!/bin/sh
# engine/engine.c -> web/engine.wasm (no libc, no imports)
set -e; cd "$(dirname "$0")"
FL="--target=wasm32 -O3 -ffp-contract=off -fno-builtin -nostdlib -ffreestanding -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all"
clang $FL -msimd128 -o web/engine.wasm engine/engine.c
clang $FL -o web/engine-scalar.wasm engine/engine.c
node tools/make_web_data.mjs # web/start.js, web/rotation.js
