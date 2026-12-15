import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import app  # noqa: E402
from lab import idp as idp_mod, resource, tokens, world  # noqa: E402


class TokenExchange(unittest.TestCase):
    def setUp(self):
        self.idp, self.files = world.build()
        self.agent = app.Agent(self.idp, self.files)

    def test_user_identity_reaches_the_tool(self):
        self.assertIn("Q4", self.agent.handle(world.login(self.idp, "alice"), "/finance/q4-forecast.md"))
        self.assertEqual(self.files.audit[-1]["subject"], "alice")

    def test_tool_enforces_the_real_users_rights(self):
        with self.assertRaises(resource.Denied):
            self.agent.handle(world.login(self.idp, "bob"), "/finance/q4-forecast.md")

    def test_exchanged_token_is_audience_bound_and_narrowed(self):
        claims = tokens.decode_unverified(
            self.agent.exchange(world.login(self.idp, "alice"), "files-api", "files:read"))
        self.assertEqual(claims["aud"], "files-api")
        self.assertEqual(claims["scope"], "files:read")
        self.assertNotIn("act", claims)   # impersonation: the agent is invisible

    def test_passthrough_is_refused_by_an_audience_checking_tool(self):
        with self.assertRaises(resource.Denied):
            self.agent.passthrough(world.login(self.idp, "alice"), "/finance/q4-forecast.md")
        self.assertIn("audience mismatch", self.files.audit[-1]["reason"])

    def test_agent_session_is_short_lived(self):
        claims = tokens.decode_unverified(
            self.agent.exchange(world.login(self.idp, "alice"), "files-api", "files:read"))
        self.assertLessEqual(claims["exp"] - claims["iat"], 120)

    def test_unknown_audience_is_invalid_target(self):
        with self.assertRaises(idp_mod.OAuthError) as ctx:
            self.agent.exchange(world.login(self.idp, "alice"), "payroll-api", "files:read")
        self.assertEqual(ctx.exception.error, "invalid_target")

    def test_scope_cannot_widen(self):
        with self.assertRaises(idp_mod.OAuthError) as ctx:
            self.agent.exchange(world.login(self.idp, "alice"), "files-api", "files:read files:write")
        self.assertEqual(ctx.exception.error, "invalid_scope")

    def test_token_for_another_client_cannot_be_exchanged(self):
        stray = self.idp.login("alice", "assistant-ui", scope="files:read", audience=["some-other-app"])
        with self.assertRaises(idp_mod.OAuthError):
            self.agent.exchange(stray, "files-api", "files:read")


if __name__ == "__main__":
    unittest.main()
