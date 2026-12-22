#!/bin/sh
# assets/*.glb -> src/models/*.js (게임 폴더에서 실행)
mkdir -p src/models
for f in assets/*.glb; do n=$(basename "$f" .glb); printf "export default %s;\n" "'$(base64 -w0 "$f")'" > src/models/$n.js; done
