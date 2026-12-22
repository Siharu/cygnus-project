#!/usr/bin/env python3
"""Serve the experimental game on IPv4 loopback using only Python's stdlib."""

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit
import webbrowser

HOST = "127.0.0.1"
DEFAULT_PORT = 8765
ROOT = Path(__file__).resolve().parent.parent
RUNTIME_DIRS = {"assets", "lib", "src"}
RUNTIME_MIME_TYPES = {
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".json": "application/json",
    ".glb": "model/gltf-binary",
    ".gltf": "model/gltf+json",
    ".wasm": "application/wasm",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ogg": "audio/ogg",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
}


class LocalGameHandler(SimpleHTTPRequestHandler):
    # Windows MIME associations vary; ES modules must have a JavaScript MIME.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, **RUNTIME_MIME_TYPES}

    def send_head(self):
        port = self.server.server_port
        # Prevent another hostname (including a DNS-rebinding host) from
        # using the loopback service. No cross-origin headers are added.
        valid_hosts = {HOST, "localhost", f"{HOST}:{port}", f"localhost:{port}"}
        if self.headers.get("Host", "").lower() not in valid_hosts:
            self.send_error(403, "Loopback hostname required")
            return None
        try:
            request = urlsplit(self.path)
            decoded = unquote(request.path, errors="strict")
            if request.netloc or request.scheme or not decoded.startswith("/"):
                raise ValueError("Invalid request path")
            parts = ("index.html",) if decoded == "/" else tuple(decoded[1:].split("/"))
            # Do not serve development metadata, directory listings, hidden
            # files, traversal paths, backslashes or Windows NTFS streams.
            if any(not p or p.startswith(".") or "\\" in p or ":" in p or "\x00" in p for p in parts):
                raise ValueError("Invalid runtime path")
            if parts != ("index.html",) and parts[0] not in RUNTIME_DIRS:
                raise ValueError("Not a runtime path")
            root = Path(self.directory).resolve()
            target = root.joinpath(*parts).resolve()
            resolved = target.relative_to(root).parts
            if resolved != ("index.html",) and (
                not resolved or resolved[0] not in RUNTIME_DIRS or
                any(p.startswith(".") for p in resolved)
            ):
                raise ValueError("Outside runtime files")
        except (ValueError, OSError, RuntimeError, UnicodeError):
            self.send_error(404, "Runtime file not found")
            return None

        if not target.is_file():
            self.send_error(404, "Runtime file not found")
            return None
        self._runtime_path = target
        return super().send_head()

    def translate_path(self, path):
        # send_head has already fully resolved and validated this file.
        return str(self._runtime_path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if self.server.verbose or (isinstance(code, int) and code >= 400 and self.path != "/favicon.ico"):
            super().log_request(code, size)


class LocalGameServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 32

    def __init__(self, port=DEFAULT_PORT, directory=ROOT, verbose=False):
        root = Path(directory).resolve()
        self.verbose = verbose

        def handler(*args, **kwargs):
            return LocalGameHandler(*args, directory=str(root), **kwargs)

        super().__init__((HOST, port), handler)


def main(argv=None):
    if sys.version_info < (3, 8):
        print("Python 3.8 or newer is required.", file=sys.stderr)
        return 1
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT,
                        help=f"Local port (default {DEFAULT_PORT}; 0 chooses a temporary port)")
    parser.add_argument("--no-browser", action="store_true", help="Print the address without opening a browser")
    parser.add_argument("--verbose", action="store_true", help="Log every local HTTP request")
    args = parser.parse_args(argv)
    if not 0 <= args.port <= 65535:
        parser.error("--port must be between 0 and 65535")

    required = ("index.html", "lib/three-r187/bootstrap.js", "lib/three-r187/build/three.module.js",
                "src/station/main.js", "assets/relay-night.webp")
    missing = [name for name in required if not (ROOT / name).is_file()]
    if missing:
        print("The game folder is incomplete. Extract/copy the entire experimental branch first.", file=sys.stderr)
        print("Missing: " + ", ".join(missing), file=sys.stderr)
        return 1

    try:
        server = LocalGameServer(args.port, ROOT, args.verbose)
    except OSError as exc:
        print(f"Cannot start local server on {HOST}:{args.port}: {exc}", file=sys.stderr)
        print(f"Close any existing game server, or choose another --port. Saves are tied to the browser address.", file=sys.stderr)
        return 1

    url = f"http://{HOST}:{server.server_port}/"
    with server:
        print(f"A Different Sky - offline experiment\nOpen: {url}", flush=True)
        print("Keep this window open while playing. Press Ctrl+C to stop.\n", flush=True)
        if not args.no_browser:
            try:
                if not webbrowser.open(url, new=2):
                    print("Open the address above in your browser.", flush=True)
            except (OSError, webbrowser.Error):
                print("Could not open a browser automatically. Open the address above.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nOffline game server stopped.", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
