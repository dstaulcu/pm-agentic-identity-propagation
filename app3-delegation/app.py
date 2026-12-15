"""app3 (tier 1, Keycloak OAuth apps): delegation with an actor (RFC 8693 `actor_token` and the `act` claim).

The agent sends two tokens: the user's (subject) and its own (actor). The new token says
"alice, acted for by research-agent" (`sub=alice`, `act.sub=service-account-research-agent`).
The authorization server only issues it if Alice has consented to this agent acting for
her, and only within the consented scope. When the agent hands work to a sub-agent, the
chain nests (`act.act`), so the tool's audit can show every hop back to the person.

In Keycloak this needs the preview delegation feature as of late 2026 (docs/keycloak.md).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lab import idp as idp_mod, resource, tokens, world  # noqa: E402


class Agent:
    def __init__(self, idp, files, client_id="research-agent", secret="agent-secret"):
        self.idp, self.files = idp, files
        self.client_id, self.secret = client_id, secret

    def own_token(self):
        return self.idp.client_credentials(self.client_id, self.secret, scope="files:read")

    def delegate(self, subject_token, audience, scope):
        form = {"grant_type": idp_mod.GRANT_TOKEN_EXCHANGE,
                "subject_token": subject_token, "subject_token_type": idp_mod.TT_ACCESS,
                "actor_token": self.own_token(), "actor_token_type": idp_mod.TT_ACCESS,
                "audience": audience, "scope": scope}
        return self.idp.token_exchange(form, self.client_id, self.secret)["access_token"]

    def handle(self, user_token, path):
        tool_token = self.delegate(user_token, "files-api", "files:read")
        return self.files.read(tool_token, path)


def build(consent=True):
    idp, files = world.build(allowed_actors={"service-account-research-agent",
                                             "service-account-summary-agent"})
    # A sub-agent that the research agent can hand work to.
    idp.add_client("summary-agent", "summary-secret", audiences={"files-api"},
                   scopes={"files:read"}, exchange=True)
    idp.clients["research-agent"]["audiences"].add("summary-agent")
    if consent:
        idp.grant_consent("alice", "service-account-research-agent", {"files:read"})
        idp.grant_consent("alice", "service-account-summary-agent", {"files:read"})
    return idp, files


def main():
    print("app3  delegation with an actor (act claim)\n")
    idp, files = build()
    research = Agent(idp, files)
    print("Alice, via the research agent:", research.handle(world.login(idp, "alice"), "/finance/q4-forecast.md"))

    # Two hops: research-agent delegates to summary-agent, which calls the tool.
    hop1 = research.delegate(world.login(idp, "alice"), "summary-agent", "files:read")
    summary = Agent(idp, files, "summary-agent", "summary-secret")
    print("Alice, via research then summary agent:", summary.handle(hop1, "/finance/q4-forecast.md"))

    print("\nAudit (subject, actors, newest actor first):")
    for e in files.audit:
        print("  ", e["subject"], e["actors"], e["decision"])

    try:
        Agent(*build(consent=False)).handle(world.login(idp, "alice"), "/finance/q4-forecast.md")
    except idp_mod.OAuthError as exc:
        print("\nWithout Alice's consent:", exc)


if __name__ == "__main__":
    main()
