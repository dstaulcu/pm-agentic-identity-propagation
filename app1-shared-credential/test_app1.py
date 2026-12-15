import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import app  # noqa: E402
from lab import world  # noqa: E402


class ServiceAccountFallback(unittest.TestCase):
    def test_bob_reads_alices_file_through_the_agent(self):
        idp, files = app.build()
        text = app.Agent(idp, files).handle(world.login(idp, "bob"), "/finance/q4-forecast.md")
        self.assertIn("Q4 forecast", text)

    def test_audit_log_loses_the_user(self):
        idp, files = app.build()
        app.Agent(idp, files).handle(world.login(idp, "bob"), "/finance/q4-forecast.md")
        self.assertEqual(files.audit[-1]["subject"], "service-account-research-agent")
        self.assertNotIn("bob", str(files.audit))


if __name__ == "__main__":
    unittest.main()
