#!/bin/sh
# Cloudflare Pages: 웹에 내보낼 파일만 _site 에 모은다 (랭킹 서버 파일과 시험 화면은 뺀다)
set -e
rm -rf _site
mkdir _site
for f in *; do
  case "$f" in
    _site|server|test.html|build.sh) ;;
    *) cp -r "$f" _site/ ;;
  esac
done
# 없는 주소에 게임 화면이 대신 나가지 않게 한다
printf '<!DOCTYPE html><meta charset="utf-8"><title>404</title><p><a href="/">마이! 족구로 가기</a></p>' > _site/404.html
