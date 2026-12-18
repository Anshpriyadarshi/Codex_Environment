"""Start a disposable private ParkPilot demo for the integration suite."""
import os
import secrets
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen


def main():
    pg = Path("node_modules/@embedded-postgres/linux-x64/native/bin/pg_ctl")
    with tempfile.TemporaryDirectory(prefix="pp-") as folder:
        env = dict(os.environ, DBDIR=folder + "/db", ODOO_DATA=folder + "/data",
                   PARK_DEMO=secrets.token_hex(24))
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        url = f"http://127.0.0.1:{port}"
        server = None
        try:
            subprocess.run(["./run.sh", "-i", "parkpilot", "--stop-after-init",
                            "--no-http"], env=env, check=True)
            for source in ("demo.py", "verify.py"):
                with open(source) as script:
                    subprocess.run(["./run.sh", "shell", "--no-http"],
                                   env=env, stdin=script, check=True)
            server = subprocess.Popen(["./run.sh", "--http-interface=127.0.0.1", "--max-cron-threads=0",
                                      f"--http-port={port}"], env=env)
            for _ in range(120):
                if server.poll() is not None:
                    raise RuntimeError("Odoo stopped before serving requests")
                try:
                    with urlopen(url + "/park", timeout=3) as response:
                        if response.status == 200:
                            break
                except OSError:
                    pass
                time.sleep(0.5)
            else:
                raise RuntimeError("Odoo startup timed out")
            subprocess.run(["node", "tests.mjs"], env=dict(env, PP_TEST_PORT=str(port)), check=True)
        finally:
            if server and server.poll() is None:
                server.terminate()
                server.wait(timeout=45)
            if Path(env["DBDIR"], "postmaster.pid").exists():
                subprocess.run([str(pg), "-D", env["DBDIR"], "-m", "fast", "stop"], check=True)


if __name__ == "__main__":
    main()
