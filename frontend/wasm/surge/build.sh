#!/usr/bin/env bash
# Builds Surge + nauty to WebAssembly. Runs inside the pinned Emscripten image:
#   npm run build:surge
# Output: src/chem/isomers/surge.mjs and src/chem/isomers/surge.wasm
set -euo pipefail

SURGE_SHA=3f8ad4c9ce96f6eef22ff5f25c30bfbdacc09911 # tag v2.0; the commit hash pins the content
NAUTY_VERSION=2_9_3
NAUTY_SHA256=9fc4edae04f88a0f5883985be3b39cf7f898fd6cc96e96b9ee25452743cc1b5b
OUT=/src/src/chem/isomers

cd /tmp
curl -sSfL -o nauty.tgz "https://users.cecs.anu.edu.au/~bdm/nauty/nauty${NAUTY_VERSION}.tar.gz"
echo "${NAUTY_SHA256}  nauty.tgz" | sha256sum -c -
tar xzf nauty.tgz
curl -sSfL -o surge.tgz "https://github.com/StructureGenerator/surge/archive/${SURGE_SHA}.tar.gz"
tar xzf surge.tgz
SURGE_DIR="/tmp/surge-${SURGE_SHA}/src"

# nauty: configure generates nauty.h; then build only the 64-bit-word, MAXN=WORDSIZE library surge needs.
cd "/tmp/nauty${NAUTY_VERSION}"
emconfigure ./configure --disable-popcnt --disable-clz >/dev/null
NAUTY_FLAGS="-O3 -DWORDSIZE=64 -DMAXN=WORDSIZE"
for f in nauty nautil naugraph schreier naurng nautinv gtools gtnauty naututil naugroup; do
  emcc $NAUTY_FLAGS -c "$f.c" -o "$f.o"
done
emar rcs nautyL1.a nauty.o nautil.o naugraph.o schreier.o naurng.o nautinv.o gtools.o gtnauty.o naututil.o naugroup.o

# surge: same defines as its Makefile, without zlib. Each call starts a fresh module instance (INVOKE_RUN=0 + callMain once).
cd "$SURGE_DIR"
emcc -O3 -I "/tmp/nauty${NAUTY_VERSION}" \
  -DWORDSIZE=64 -DMAXN=WORDSIZE \
  -DOUTPROC=surgeproc -DPREPRUNE=surgepreprune -DPRUNE=surgeprune -DGENG_MAIN=geng_main \
  surge.c geng.c planarity.c "/tmp/nauty${NAUTY_VERSION}/nautyL1.a" \
  -o "$OUT/surge.mjs" \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createSurge \
  -sINVOKE_RUN=0 -sEXIT_RUNTIME=1 -sALLOW_MEMORY_GROWTH=1 \
  -sENVIRONMENT=web,worker,node \
  -sEXPORTED_RUNTIME_METHODS=callMain

echo "built $OUT/surge.mjs $OUT/surge.wasm"
