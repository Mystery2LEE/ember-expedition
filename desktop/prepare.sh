#!/bin/sh
# 게임 소스를 앱 폴더로 복사하고 글꼴을 함께 담는다. 사용: sh prepare.sh <게임 폴더>
set -e; G=${1:-../game}; rm -rf app; mkdir -p app/fonts/files; cp -r "$G/index.html" "$G/src" "$G/lib" "$G/assets" app/; rm -rf app/src/models
: > app/fonts/fonts.css
for f in do-hyeon/400 black-han-sans/400 ibm-plex-sans-kr/400 ibm-plex-sans-kr/500 ibm-plex-sans-kr/700; do cat node_modules/@fontsource/$f.css >> app/fonts/fonts.css; done
grep -o 'files/[^)]*woff2' app/fonts/fonts.css | sort -u | while read x; do find node_modules/@fontsource -path "*/$x" -exec cp {} app/fonts/files/ \; ; done
sed -i -E 's/, *url\([^)]*\.woff\) *format\(.woff.\)//g' app/fonts/fonts.css
sed -i -e '/fonts.gstatic.com/d' -e 's#https://fonts.googleapis.com/css2[^"]*#./fonts/fonts.css#' app/index.html
