import json
import os
import re
import smtplib
import ssl
import time
from collections import deque
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

TO = "jitendra25042006@gmail.com"
ROOT = Path(__file__).resolve().parent
PUBLIC = {"/", "/index.html", "/styles.css", "/script.js", "/Jitendra_Swami_Resume.pdf"}
attempts = deque()
lock = Lock()


def deliver(data):
    if not isinstance(data, dict):
        return 400, "Invalid form."
    values = []
    for key, limit in (("name", 100), ("email", 254), ("message", 5000)):
        value = data.get(key)
        if not isinstance(value, str) or not value.strip() or len(value) > limit:
            return 400, f"Check your {key} (up to {limit} characters)."
        values.append(value.strip())
    name, email, body = values
    if not re.fullmatch(r"[A-Za-z0-9_+.%'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+", email):
        return 400, "Enter a valid email address."
    if any(c in name for c in "\r\n"):
        return 400, "Enter your name on one line."
    host, user, password, sender = [os.getenv("SMTP_" + k) for k in ("HOST","USER","PASSWORD","FROM")]
    if not all((host, user, password, sender)):
        return 503, "Email delivery is not configured. Please contact " + TO + " directly."
    with lock:
        now = time.monotonic()
        while attempts and attempts[0] < now - 60:
            attempts.popleft()
        if len(attempts) >= 5:
            return 429, "Too many attempts. Please wait a minute and try again."
        attempts.append(now)
    try:
        msg = EmailMessage()
        msg["From"], msg["To"], msg["Reply-To"] = sender, TO, email
        msg["Subject"] = "Portfolio contact form"
        msg.set_content(f"Name: {name}\nEmail: {email}\n\n{body}")
        with smtplib.SMTP_SSL(host, int(os.getenv("SMTP_PORT", "465")),
                               timeout=8, context=ssl.create_default_context()) as smtp:
            smtp.login(user, password)
            smtp.send_message(msg, from_addr=sender, to_addrs=[TO])
    except (OSError, ValueError, OverflowError):
        return 502, "Could not confirm email delivery. Try again later or contact " + TO + "."
    return 200, None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        if urlsplit(self.path).path not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        if self.path != "/api/contact":
            return self.send_error(404)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < size <= 65536:
                raise ValueError
            code, error = deliver(json.loads(self.rfile.read(size)))
        except (ValueError, RecursionError):
            code, error = 400, "Invalid request. Check your form and try again."
        payload = json.dumps({"sent": code == 200, "error": error}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8090), Handler).serve_forever()
