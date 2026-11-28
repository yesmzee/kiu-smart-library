"""Local runner for KIU Smart Library wrapping the Flask WSGI app in api/index.py."""

from __future__ import annotations

import os
from werkzeug.serving import make_server

import db
from api.index import app

HOST = os.environ.get("KIU_HOST", "127.0.0.1")
PORT = int(os.environ.get("KIU_PORT", "8000"))


def run() -> None:
    db.ensure_db_ready()
    server = make_server(HOST, PORT, app, threaded=True)
    print(f"KIU Smart Library Flask server running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down KIU Smart Library server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    run()
