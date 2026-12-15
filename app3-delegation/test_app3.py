import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import app  # noqa: E402
from lab import idp as idp_mod, resource, tokens, world  # noqa: E402


class Delegation(unittest.TestCase):
    def test_token_names_user_and_agent(self):
        idp, files = app.build()
        claims = tokens.decode_unverified(
            app.Agent(idp, files).delegate(world.login(idp, "alice"), "files-api", "files:read"))
        self.assertEqual(claims["sub"], "alice")
        self.assertEqual(claims["act"], {"sub": "service-account-research-agent"})

    def test_audit_links_action_to_user_and_agent(self):
        idp, files = app.build()
        app.Agent(idp, files).handle(world.login(idp, "alice"), "/finance/q4-forecast.md")
        self.assertEqual(files.audit[-1]["subject"], "alice")
        self.assertEqual(files.audit[-1]["actors"], ["service-account-research-agent"])

    def test_chain_nests_across_hops(self):
        idp, files = app.build()
        hop1 = app.Agent(idp, files).delegate(world.login(idp, "alice"), "summary-agent", "files:read")
        app.Agent(idp, files, "summary-agent", "summary-secret").handle(hop1, "/finance/q4-forecast.md")
        self.assertEqual(files.audit[-1]["actors"],
                         ["service-account-summary-agent", "service-account-research-agent"])

    def test_no_consent_no_token(self):
        idp, files = app.build(consent=False)
        with self.assertRaises(idp_mod.OAuthError):
            app.Agent(idp, files).handle(world.login(idp, "alice"), "/finance/q4-forecast.md")

    def test_consent_limits_scope(self):
        idp, files = app.build()
        idp.clients["research-agent"]["scopes"].add("chat")
        with self.assertRaises(idp_mod.OAuthError) as ctx:
            app.Agent(idp, files).delegate(world.login(idp, "alice"), "files-api", "chat")
        self.assertEqual(ctx.exception.error, "invalid_scope")

    def test_tool_can_refuse_unknown_actors(self):
        idp, files = app.build()
        files.allowed_actors = {"some-other-agent"}
        with self.assertRaises(resource.Denied):
            app.Agent(idp, files).handle(world.login(idp, "alice"), "/finance/q4-forecast.md")

    def test_delegation_does_not_lift_user_rights(self):
        idp, files = app.build()
        idp.grant_consent("bob", "service-account-research-agent", {"files:read"})
        with self.assertRaises(resource.Denied):
            app.Agent(idp, files).handle(world.login(idp, "bob"), "/finance/q4-forecast.md")


if __name__ == "__main__":
    unittest.main()
