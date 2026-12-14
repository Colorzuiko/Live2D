#!/bin/zsh
cd "${0:A:h}" || exit 1
if [[ ! -f dist/index.html ]]; then
  print '請先在專案目錄執行 npm ci 與 npm run build。'
  exit 1
fi
exec python3 -u - <<'PY'
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from webbrowser import open_new_tab

handler = partial(SimpleHTTPRequestHandler, directory="dist")
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print("Zuiko Studio", url, "　按 Control+C 停止預覽。")
    open_new_tab(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
