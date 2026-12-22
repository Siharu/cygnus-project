"""Exercise the real stdlib offline launcher without opening a browser."""
import http.client
from pathlib import Path
import queue
import re
import runpy
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "play_offline.py"


class OfflineLauncherTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Launch outside the game folder to reproduce double-click / shortcut use.
        cls.other_directory = tempfile.TemporaryDirectory()
        cls.proc = subprocess.Popen(
            [sys.executable, str(SCRIPT), "--port", "0", "--no-browser"],
            cwd=cls.other_directory.name,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
        )
        cls.addClassCleanup(cls.stop_process)
        lines = queue.Queue()

        def read_output():
            for line in cls.proc.stdout:
                lines.put(line)
            lines.put(None)

        threading.Thread(target=read_output, daemon=True).start()
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            try:
                line = lines.get(timeout=max(0.1, deadline - time.monotonic()))
            except queue.Empty:
                raise RuntimeError("Launcher did not publish a loopback address before startup timeout") from None
            if line is None:
                raise RuntimeError("Launcher exited before printing its address")
            match = re.search(r"Open: (http://127\.0\.0\.1:\d+/)", line)
            if match:
                cls.url = urlsplit(match.group(1))
                break
        else:
            raise RuntimeError("Launcher did not publish a loopback address")

    @classmethod
    def stop_process(cls):
        if cls.proc.poll() is None:
            cls.proc.terminate()
        try:
            cls.proc.wait(timeout=20)
        except subprocess.TimeoutExpired:
            cls.proc.kill()
            cls.proc.wait(timeout=20)
        cls.proc.stdout.close()
        cls.proc.stderr.close()
        cls.other_directory.cleanup()

    def request(self, path, method="GET", headers=None):
        conn = http.client.HTTPConnection(self.url.hostname, self.url.port, timeout=20)
        try:
            conn.request(method, path, headers=headers or {})
            response = conn.getresponse()
            return response.status, {name.lower(): value for name, value in response.getheaders()}, response.read()
        finally:
            conn.close()

    def test_entry_works_from_another_directory_and_preserves_query(self):
        code, headers, body = self.request("/")
        self.assertEqual(code, 200)
        self.assertIn(b"A Different Sky", body)
        self.assertIn(b"three-r187", body)
        self.assertEqual(headers["content-type"], "text/html")
        self.assertEqual(headers["x-content-type-options"], "nosniff")
        self.assertNotIn("access-control-allow-origin", headers)
        self.assertEqual(self.request("/?nointro")[2], body)

    def test_essential_runtime_modules_and_assets_have_correct_mime(self):
        checks = {
            "/src/station/main.js": "text/javascript",
            "/lib/three-r187/build/three.module.js": "text/javascript",
            "/lib/three-r187/examples/jsm/loaders/GLTFLoader.js": "text/javascript",
            "/assets/game/locations/field.glb": "model/gltf-binary",
            "/assets/relay-night.webp": "image/webp",
            "/src/station/story/fonts/pixelify-sans-latin-400-normal.woff2": "font/woff2",
        }
        for path, mime in checks.items():
            with self.subTest(path=path):
                code, headers, body = self.request(path, method="HEAD")
                self.assertEqual(code, 200)
                self.assertEqual(headers["content-type"], mime)
                self.assertGreater(int(headers["content-length"]), 0)
                self.assertEqual(body, b"")

    def test_no_directory_listing_metadata_traversal_or_foreign_host(self):
        for path in ("/.git/config", "/docs/EXPERIMENT_THREE_R187.md", "/assets/",
                     "/src/", "/assets/%2e%2e/index.html", "/assets/foo%5c..%5cbar",
                     "/assets/README.md:secret", "/story/CHAPTER_1.1_PLAN.md"):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 404)
        self.assertEqual(self.request("/", headers={"Host": "external.example"})[0], 403)
        self.assertEqual(self.request("/", method="POST")[0], 501)

    def test_loopback_binding_and_stable_default_port(self):
        module = runpy.run_path(str(SCRIPT))
        self.assertEqual(module["HOST"], "127.0.0.1")
        self.assertEqual(module["DEFAULT_PORT"], 8765)
        with module["LocalGameServer"](port=0) as another:
            self.assertEqual(another.server_address[0], "127.0.0.1")
        # An occupied port fails clearly rather than silently moving to
        # an origin whose browser save data is different.
        duplicate = subprocess.run(
            [sys.executable, str(SCRIPT), "--port", str(self.url.port), "--no-browser"],
            capture_output=True, timeout=60, text=True,
        )
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertIn("Cannot start local server", duplicate.stderr)
        self.assertIn("Saves are tied to the browser address", duplicate.stderr)


if __name__ == "__main__":
    unittest.main()
