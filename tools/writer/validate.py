"""Fetch verified upstream assets and serve the Writer validation page on loopback."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urlsplit

import l10n
import qt_font

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".phase2" / "upstream"
MANIFEST = Path(__file__).with_name("assets.json")


def check_manifest(assets):
    required = {"soffice.js", "soffice.wasm", "soffice.data", "soffice.data.js.metadata",
                "zeta.js", "ZetaJS-LICENSE", "polib.whl"}
    if not isinstance(assets, dict) or not required <= assets.keys():
        raise ValueError("Missing required upstream assets")
    for name, asset in assets.items():
        if not re.fullmatch(r"(?:fonts/|po/)?[A-Za-z0-9][A-Za-z0-9._-]*", name):
            raise ValueError(f"Invalid asset path: {name}")
        if not isinstance(asset, dict) or set(asset) != {"url", "sha256"}:
            raise ValueError(f"Invalid asset fields: {name}")
        url = urlsplit(asset["url"])
        if url.scheme != "https" or url.netloc not in {
            "cdn.zetaoffice.net", "raw.githubusercontent.com", "files.pythonhosted.org"
        } or not url.path or url.query or url.fragment:
            raise ValueError(f"Invalid upstream URL for {name}")
        if not re.fullmatch(r"[0-9a-f]{64}", asset["sha256"]):
            raise ValueError(f"Invalid SHA-256 for {name}")


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def download(item):
    name, asset = item
    target = CACHE / name
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_file():
        if sha256(target) != asset["sha256"]:
            raise ValueError(f"SHA-256 mismatch for cached {name}. Remove that file and retry.")
        return
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temp:
        temporary = Path(temp.name)
    try:
        subprocess.run(["curl", "--disable", "--fail", "--silent", "--show-error",
                        "--location", "--proto", "=https", "--proto-redir", "=https",
                        "--compressed", "--retry", "2", "--max-time", "180",
                        "--output", str(temporary), asset["url"]], check=True)
        if sha256(temporary) != asset["sha256"]:
            raise ValueError(f"SHA-256 mismatch for download: {name}")
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)


def verify_assets():
    assets = json.loads(MANIFEST.read_text())
    check_manifest(assets)
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(download, assets.items()))
    print("Verified upstream SHA-256 manifest.", flush=True)
    return assets


def serve(locale, port, assets, qt_font_probe=False):
    with tempfile.TemporaryDirectory(dir=CACHE.parent, prefix="runtime-") as folder:
        data = Path(folder) if locale == "ko" else CACHE
        if locale == "ko":
            print("Korean labels:", l10n.prepare(CACHE, data, assets, qt_font_probe), flush=True)
        wasm = CACHE / "soffice.wasm"
        if qt_font_probe:
            if assets[wasm.name]["sha256"] != qt_font.UPSTREAM_SHA256:
                raise ValueError("The Qt font probe requires the Phase 2 WASM hash")
            qt_font.redirect_font(wasm, data / wasm.name)
            wasm = data / wasm.name
            print(f"Local Qt font probe SHA-256: {sha256(wasm)}", flush=True)

        web = ROOT / "web" / "validation"
        writer = ROOT / "web" / "writer"
        routes = {"/": web / "index.html",
                  "/writer": writer / "index.html",
                  "/writer.css": writer / "writer.css",
                  "/writer-rpc.js": writer / "rpc.js",
                  "/writer-inline.js": writer / "inline.js",
                  "/writer-diagnostics.js": web / "diagnostics.js",
                  "/shell.js": writer / "app.js",
                  "/office.js": web / "office.js",
                  "/ime.js": web / "ime.js",
                  "/soffice.wasm": wasm,
                  "/soffice.data": data / "soffice.data",
                  "/soffice.data.js.metadata": data / "soffice.data.js.metadata"}
        routes.update({f"/{name}": CACHE / name for name in ("soffice.js", "zeta.js")})

        class Handler(SimpleHTTPRequestHandler):
            def send_head(self):
                self.route = routes.get(urlsplit(self.path).path)
                if self.route is None:
                    self.send_error(404)
                    return None
                return super().send_head()

            def translate_path(self, path):
                return str(self.route)

            def end_headers(self):
                self.send_header("Cross-Origin-Opener-Policy", "same-origin")
                self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
                self.send_header("Content-Security-Policy",
                                 "connect-src 'self' blob:; img-src 'self' blob: data:; "
                                 "object-src 'none'; form-action 'none'; base-uri 'none'")
                self.send_header("Referrer-Policy", "no-referrer")
                self.send_header("Cache-Control", "no-store")
                super().end_headers()

            extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm"}

        with ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
            print(f"http://127.0.0.1:{port}/ ({locale})", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["fetch", "serve"])
    parser.add_argument("--locale", choices=["en-US", "ko"], default="ko")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--qt-font-probe", action="store_true",
                        help="Use a locally derived Qt font path for the pinned WASM")
    args = parser.parse_args()
    if args.qt_font_probe and (args.command != "serve" or args.locale != "ko"):
        parser.error("--qt-font-probe requires serve --locale ko")
    assets = verify_assets()
    if args.command == "serve":
        serve(args.locale, args.port, assets, args.qt_font_probe)


if __name__ == "__main__":
    main()
