"""app2 (tier 1, apps that already use Keycloak OAuth): agent-appropriate,
down-scoped session tokens with OAuth 2.0 Token Exchange (RFC 8693).

The tempting shortcut is to forward the user's own token to the tool (token passthrough).
It only works if the tool skips its audience check, and the token carries every scope the
user has. `passthrough()` below shows it being refused by a correct tool.

Instead, the agent trades the user's token for a new one minted for the tool (`aud=files-api`)
with only the scope the tool needs, for a short agent session (120 s here). The tool checks its audience and sees the real user,
so Bob is refused Alice's file and the audit log names the right person.

What is still missing: the token says nothing about the agent. In RFC 8693 terms this is
impersonation, because the agent is indistinguishable from the user. app3 adds the actor.
This is the flow Keycloak's standard token exchange supports today (docs/keycloak.md).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lab import idp as idp_mod, resource, tokens, world  # noqa: E402


class Agent:
    client_id, secret = "research-agent", "agent-secret"

    def __init__(self, idp, files):
        self.idp, self.files = idp, files

    def exchange(self, user_token, audience, scope):
        form = {"grant_type": idp_mod.GRANT_TOKEN_EXCHANGE,
                "subject_token": user_token, "subject_token_type": idp_mod.TT_ACCESS,
                "audience": audience, "scope": scope}
        return self.idp.token_exchange(form, self.client_id, self.secret)["access_token"]

    def passthrough(self, user_token, path):
        """The anti-pattern: forward the user's token unchanged."""
        return self.files.read(user_token, path)

    def handle(self, user_token, path):
        tokens.verify(user_token, audience=self.client_id)
        tool_token = self.exchange(user_token, "files-api", "files:read")
        return self.files.read(tool_token, path)


def main():
    print("app2  down-scoped session tokens by token exchange (RFC 8693)\n")
    idp, files = world.build()
    agent = Agent(idp, files)
    try:
        agent.passthrough(world.login(idp, "alice"), "/finance/q4-forecast.md")
    except resource.Denied as exc:
        print("Passthrough refused by the tool:", exc)
    files.audit.clear()
    print("Alice reads her forecast:", agent.handle(world.login(idp, "alice"), "/finance/q4-forecast.md"))
    try:
        agent.handle(world.login(idp, "bob"), "/finance/q4-forecast.md")
    except resource.Denied as exc:
        print("Bob is refused:", exc)
    claims = tokens.decode_unverified(agent.exchange(world.login(idp, "alice"), "files-api", "files:read"))
    shown = {k: claims[k] for k in ("sub", "aud", "azp", "scope")}
    shown["lifetime_s"] = claims["exp"] - claims["iat"]
    print("\nExchanged token claims:", shown)
    print("Audit:", [(e["subject"], e["decision"]) for e in files.audit])
    print("\nStill missing: nothing in the token says an agent did this (no `act` claim).")


if __name__ == "__main__":
    main()
