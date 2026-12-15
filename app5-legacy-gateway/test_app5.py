import os
import sys
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, ".."))
import importlib.util  # noqa: E402

spec = importlib.util.spec_from_file_location("app5", os.path.join(HERE, "app.py"))
app5 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app5)
from lab import resource, world  # noqa: E402

PATH = r"\\corp\dfs\finance\q4.xlsx"


class LegacyGateway(unittest.TestCase):
    def setUp(self):
        self.idp, self.files, self.gw, self.share = app5.build()
        self.agent = app5.DelegatingAgent(self.idp, self.files)

    def token(self, user):
        return self.agent.delegate(world.login(self.idp, user), self.gw.audience, "files:read")

    def test_user_with_entitlement_reads_through_gateway(self):
        self.assertEqual(self.gw.read(self.token("alice"), PATH), "Q4 workbook")

    def test_user_without_entitlement_is_denied_before_the_share(self):
        with self.assertRaises(resource.Denied):
            self.gw.read(self.token("bob"), PATH)
        self.assertEqual(self.share.log, [])

    def test_gateway_audit_keeps_user_and_agent(self):
        self.gw.read(self.token("alice"), PATH)
        self.assertEqual(self.gw.audit[-1]["subject"], "alice")
        self.assertEqual(self.gw.audit[-1]["actors"], ["service-account-research-agent"])
        self.assertEqual(self.share.log[-1]["who"], "svc-share-gateway")

    def test_unmapped_path_is_default_deny(self):
        with self.assertRaises(resource.Denied):
            self.gw.read(self.token("alice"), r"\\corp\dfs\hr\salaries.xlsx")

    def test_longest_prefix_wins(self):
        self.gw.policies = dict(self.gw.policies)
        self.gw.policies[r"\\corp\dfs\finance\board"] = {"board"}
        self.assertEqual(self.gw.policy_for(r"\\corp\dfs\finance\board\minutes.docx"), {"board"})
        self.assertEqual(self.gw.policy_for(PATH), {"finance"})

    def test_token_for_another_audience_is_rejected(self):
        wrong = self.agent.delegate(world.login(self.idp, "alice"), "files-api", "files:read")
        with self.assertRaises(resource.Denied):
            self.gw.read(wrong, PATH)


if __name__ == "__main__":
    unittest.main()
