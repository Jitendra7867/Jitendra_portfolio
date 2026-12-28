import unittest
from unittest.mock import patch
import server

class ContactTest(unittest.TestCase):
    @patch.dict("os.environ", {}, clear=True)
    @patch("server.smtplib.SMTP_SSL")
    def test_delivery(self, transport):
        data = dict(name="Test", email="test@example.org", message="Test only")
        for invalid in [dict(message=" "),dict(email="wrong"),dict(name="a\nb"),dict(message="a"*5001)]:
            self.assertEqual(server.deliver(data | invalid)[0], 400)
        self.assertEqual(server.deliver(data)[0], 503)
        transport.assert_not_called()
        with patch.dict("os.environ", SMTP_HOST="mail.invalid", SMTP_USER="test",
                        SMTP_PASSWORD="mock", SMTP_FROM="sender@example.org"):
            smtp = transport.return_value.__enter__.return_value
            self.assertEqual(server.deliver(data | {"to":"other@example.org"})[0], 200)
            call = smtp.send_message.call_args
            self.assertEqual(call.kwargs["to_addrs"], ["jitendra25042006@gmail.com"])
            self.assertEqual(call.args[0]["Reply-To"], data["email"])
            self.assertIn(data["message"], call.args[0].get_content())
            smtp.send_message.side_effect = server.smtplib.SMTPException("test")
            self.assertEqual(server.deliver(data)[0], 502)

    @patch.dict("os.environ", {}, clear=True)
    @patch("server.smtplib.SMTP_SSL")
    def test_http(self, transport):
        import json
        import threading
        from http.client import HTTPConnection
        with server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler) as http:
            worker = threading.Thread(target=http.serve_forever, daemon=True)
            worker.start()

            def post(data):
                conn = HTTPConnection(*http.server_address, timeout=3)
                conn.request("POST", "/api/contact", json.dumps(data),
                             {"Content-Type": "application/json"})
                response = conn.getresponse()
                result = response.status, json.loads(response.read())["sent"]
                conn.close()
                return result
            try:
                form = dict(name="Example", email="visitor@example.org", message="Local test")
                self.assertEqual(post({}), (400, False))
                self.assertEqual(post(form), (503, False))
                transport.assert_not_called()
                with patch.dict("os.environ", SMTP_HOST="smtp.gmail.com", SMTP_USER=server.TO,
                                SMTP_FROM=server.TO, SMTP_PASSWORD="mock"):
                    self.assertEqual(post(form), (200, True))
                    self.assertEqual(transport.call_args.args, ("smtp.gmail.com", 465))
                    transport.side_effect = server.smtplib.SMTPAuthenticationError(535, b"test")
                    self.assertEqual(post(form), (502, False))
            finally:
                http.shutdown()
                worker.join()
