#!/bin/bash
# 水脉地图 · macOS / Linux 本地预览：双击运行（第一次如被系统拦下，右键 → 打开）
cd "$(dirname "$0")" || exit 1
PORT=8000
while lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1 || (command -v ss >/dev/null && ss -ltn 2>/dev/null | grep -q ":$PORT "); do PORT=$((PORT+1)); done
URL="http://localhost:$PORT/index.html"
echo ""
echo "  水脉地图已在本机启动： $URL"
echo "  看完关掉这个窗口（或按 Ctrl+C）即可停止。"
echo ""
( sleep 1.5; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") ) >/dev/null 2>&1 &
if command -v python3 >/dev/null 2>&1 && python3 -c 'import http.server' >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v php >/dev/null 2>&1; then
  exec php -S "127.0.0.1:$PORT"
elif command -v ruby >/dev/null 2>&1; then
  exec ruby -run -e httpd . -p "$PORT" -b 127.0.0.1
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes serve -l "$PORT" .
else
  echo "这台电脑上没有找到 Python 3。请先安装（https://www.python.org/downloads/），再双击本文件。"
  read -r -p "按回车退出" _
fi
