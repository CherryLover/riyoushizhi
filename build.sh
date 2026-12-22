#!/bin/sh
# engine/engine.c -> two WebAssembly builds (no libc, no imports) -> web/start.js
set -e; cd "$(dirname "$0")"
FL="--target=wasm32 -O3 -ffp-contract=off -fno-builtin -nostdlib -ffreestanding -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all"
clang $FL -msimd128 -o engine/engine.wasm engine/engine.c
clang $FL -o engine/engine-scalar.wasm engine/engine.c
node tools/make_web_data.mjs # web/start.js, web/rotation.js
# Then, if the physics or the text changed: node tools/make_without.mjs && node tools/make_refit.mjs && node tools/make_book.mjs
