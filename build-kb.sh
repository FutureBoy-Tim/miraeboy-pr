#!/usr/bin/env bash
# kb.json(정본) → kb.js(브라우저에서 바로 쓰는 사본) 생성
# 지식베이스를 고칠 때는 kb.json만 고치고 이 스크립트를 실행하세요.
set -euo pipefail
cd "$(dirname "$0")"
{
  echo "/* 자동 생성 파일 — kb.json 을 고친 뒤 ./build-kb.sh 를 실행하세요. 직접 수정하지 마세요. */"
  printf 'window.MIRAEBOY_KB = '
  cat kb.json
  printf ';\n'
} > kb.js
echo "kb.js 생성 완료 ($(wc -c < kb.js) bytes, Q&A $(grep -c '"id":' kb.json)개)"
