"""
짭이플스토리 (JjapleStory) Standalone Desktop App Launcher
- Starts embedded FastAPI server (API + bundled React/Vite dist + SQLite) on a free localhost port
- Opens a native Windows Edge WebView2 desktop window via pywebview (no browser bar, no terminal needed)
- Supports `--smoke-test` flag for automated headless CI/packaging verification
"""

import socket
import sys
import threading
import time
import urllib.request
import webbrowser

import uvicorn

from app.main import app


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_for_server(url: str, timeout_sec: float = 12.0) -> bool:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.12)
    return False


def main() -> int:
    smoke_test = "--smoke-test" in sys.argv
    port = find_free_port()
    base_url = f"http://127.0.0.1:{port}"

    # log_config=None prevents crashes in PyInstaller --noconsole mode where sys.stdout is None
    config = uvicorn.Config(
        app=app,
        host="127.0.0.1",
        port=port,
        log_level="warning",
        log_config=None,
    )
    server = uvicorn.Server(config)

    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    ready = wait_for_server(f"{base_url}/api/health", timeout_sec=12.0)
    if not ready:
        server.should_exit = True
        return 1

    if smoke_test:
        # Verify both SPA HTML & API work cleanly from inside the standalone executable
        with urllib.request.urlopen(f"{base_url}/", timeout=3.0) as r_html:
            html_body = r_html.read().decode("utf-8", errors="ignore")
            assert r_html.status == 200 and "<div id=\"root\">" in html_body, "Frontend HTML missing"
        with urllib.request.urlopen(f"{base_url}/api/settings", timeout=3.0) as r_set:
            assert r_set.status == 200, "Settings API failed"
        print(f"SMOKE_TEST_PASSED:{base_url}")
        server.should_exit = True
        thread.join(timeout=3.0)
        return 0

    try:
        import webview

        webview.create_window(
            title="짭이플스토리 — 20직업 2D 액션 RPG & 혜자 큐브",
            url=base_url,
            width=1360,
            height=820,
            min_size=(1024, 680),
            resizable=True,
            background_color="#020617",
        )
        webview.start(debug=False)
    except Exception:
        # Graceful fallback: open system default browser if WebView2 runtime is unavailable
        webbrowser.open(base_url)
        try:
            while thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass
    finally:
        server.should_exit = True
        thread.join(timeout=3.0)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
