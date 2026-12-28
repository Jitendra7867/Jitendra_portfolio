"""Opt-in local Gmail delivery. Never write the app password to disk."""
import getpass
import os
import sys
import warnings

import server


def main():
    if not sys.stdin.isatty():
        raise SystemExit("Run directly in an interactive terminal.")
    with server.ThreadingHTTPServer(("127.0.0.1", 8091), server.Handler) as http:
        print("Gmail sender and destination:", server.TO)
        print("Starting enables live delivery on submission. Ctrl+C cancels.")
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            secret = getpass.getpass("Gmail app password (hidden): ").replace(" ", "")
        if len(secret) != 16 or not secret.isascii() or not secret.isalnum():
            raise SystemExit("Expected a 16-character Google app password.")
        os.environ.update(SMTP_HOST="smtp.gmail.com", SMTP_PORT="465",
                          SMTP_USER=server.TO, SMTP_FROM=server.TO, SMTP_PASSWORD=secret)
        del secret
        print("Live mode at http://127.0.0.1:8091/#contact . Ctrl+C stops it.")
        try:
            http.serve_forever()
        finally:
            os.environ.pop("SMTP_PASSWORD", None)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
