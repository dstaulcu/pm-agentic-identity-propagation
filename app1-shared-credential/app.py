"""app1: the shared-credential baseline that all three tiers start from.

The agent calls tools with its own service account (or API key).

The agent knows who asked, but the tool only ever sees `service-account-research-agent`.
To make the agent useful, the service account is trusted to read everything, so the
agent becomes a confused deputy: Bob can read Alice's finance file through it, and the
audit log cannot say who really asked.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lab import tokens, world  # noqa: E402


class Agent:
    def __init__(self, idp, files):
        self.idp, self.files = idp, files
        # One long-lived token for every user. This is the gap.
        self.service_token = idp.client_credentials("research-agent", "agent-secret",
                                                    scope="files:read", audience="files-api")

    def handle(self, user_token, path):
        user = tokens.verify(user_token, audience="research-agent")["sub"]
        print(f"  agent: {user} asked for {path}; calling files-api as the service account")
        return self.files.read(self.service_token, path)


def build():
    return world.build(trusted_services={"service-account-research-agent"})


def main():
    idp, files = build()
    agent = Agent(idp, files)
    print("app1  service-account fallback (broken baseline)\n")
    print("Bob asks the agent for Alice's finance forecast:")
    print("  result:", agent.handle(world.login(idp, "bob"), "/finance/q4-forecast.md"))
    print("\nWhat the files-api audit log recorded:")
    for e in files.audit:
        print("  ", {k: e[k] for k in ("subject", "path", "decision")})
    print("\nGap: the user is lost at the tool, so the tool cannot enforce Bob's rights or say who asked.")


if __name__ == "__main__":
    main()
