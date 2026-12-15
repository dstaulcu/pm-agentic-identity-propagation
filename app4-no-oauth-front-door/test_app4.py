import importlib.util
import os
import sys
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, ".."))
spec = importlib.util.spec_from_file_location("app4", os.path.join(HERE, "app.py"))
app4 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app4)
from lab import resource  # noqa: E402


class FrontDoor(unittest.TestCase):
    def setUp(self):
        self.idp, self.files, self.app, self.door = app4.build()
        self.agent = app4.DelegatingAgent(self.idp, self.files)

    def token(self, user, scope="tickets:read"):
        return self.agent.delegate(app4.login(self.idp, user), "front-door", scope)

    def test_baseline_shared_key_hides_the_user(self):
        app4.baseline(self.app)
        self.assertEqual(self.app.log[-1]["user"], "bot")

    def test_app_logs_user_and_agent(self):
        self.door.call(self.token("alice"), "GET", "T-1")
        self.assertEqual(self.app.log[-1]["user"], "alice")
        self.assertEqual(self.app.log[-1]["via"], "service-account-research-agent")

    def test_agent_scope_limits_routes_even_for_an_editor(self):
        with self.assertRaises(resource.Denied):
            self.door.call(self.token("alice"), "PUT", "T-1", "x")
        self.assertEqual(self.app.tickets["T-1"], "VPN flaky in building 4")

    def test_app_still_enforces_its_own_roles(self):
        self.idp.grant_consent("bob", "service-account-research-agent", {"tickets:read", "tickets:write"})
        with self.assertRaises(resource.Denied):
            self.door.call(self.token("bob", "tickets:read tickets:write"), "PUT", "T-1", "x")

    def test_forged_headers_are_refused(self):
        with self.assertRaises(resource.Denied):
            self.app.call({"X-User": "alice", "X-Actor": "", "X-Proxy-Signature": "bad"}, "GET", "T-1")

    def test_token_for_another_audience_is_refused(self):
        wrong = self.agent.delegate(app4.login(self.idp, "alice"), "files-api", "tickets:read")
        with self.assertRaises(resource.Denied):
            self.door.call(wrong, "GET", "T-1")


if __name__ == "__main__":
    unittest.main()
