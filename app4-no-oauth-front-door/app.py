"""app4 (tier 2, apps with no OAuth at all): an identity-aware front door.

The internal app has its own users and roles but no OAuth. Today agents reach it with a
shared "bot" API key, so every agent action looks like the bot (baseline, see `baseline()`).

The front door (an identity-aware proxy, e.g. oauth2-proxy or an API gateway with a Keycloak
plugin) is the app's only entrance. It validates the agent's delegated token (audience
`front-door`), allows agents only the read routes their scope covers, and forwards the user and
the agent as headers signed with a key only the proxy and the app share. The app maps the user to
its own account, enforces its own roles, and logs "alice via research-agent". The app itself
changes only to trust signed headers instead of its API key.
"""
import hashlib
import hmac
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lab import resource, tokens, world  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app3-delegation"))
from app import Agent as DelegatingAgent  # noqa: E402  (reuse app3's agent)

PROXY_LINK_KEY = b"demo-proxy-to-app-key"


def sign_headers(user, actor):
    msg = f"{user}|{actor}".encode()
    return {"X-User": user, "X-Actor": actor,
            "X-Proxy-Signature": hmac.new(PROXY_LINK_KEY, msg, hashlib.sha256).hexdigest()}


class InternalApp:
    """A ticketing app with local accounts and roles, and no OAuth."""

    def __init__(self):
        self.roles = {"alice": {"reader", "editor"}, "bob": {"reader"}, "bot": {"reader", "editor", "admin"}}
        self.api_keys = {"bot-api-key": "bot"}           # the legacy shared credential
        self.tickets = {"T-1": "VPN flaky in building 4"}
        self.log = []

    def _who(self, headers):
        if "X-Api-Key" in headers:
            return self.api_keys.get(headers["X-Api-Key"]), None
        expected = hmac.new(PROXY_LINK_KEY, f"{headers.get('X-User')}|{headers.get('X-Actor')}".encode(),
                            hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, headers.get("X-Proxy-Signature", "")):
            return None, None
        return headers["X-User"], headers["X-Actor"] or None

    def call(self, headers, method, ticket, text=None):
        user, actor = self._who(headers)
        if user is None or user not in self.roles:
            raise resource.Denied("unknown caller")
        need = "reader" if method == "GET" else "editor"
        allowed = need in self.roles[user]
        self.log.append({"user": user, "via": actor, "method": method, "ticket": ticket,
                         "decision": "allow" if allowed else "deny"})
        if not allowed:
            raise resource.Denied(f"{user} lacks role {need}")
        if method == "GET":
            return self.tickets[ticket]
        self.tickets[ticket] = text
        return "ok"


class FrontDoor:
    audience = "front-door"
    route_scopes = {"GET": "tickets:read", "PUT": "tickets:write"}

    def __init__(self, app):
        self.app = app

    def call(self, token, method, ticket, text=None):
        try:
            claims = tokens.verify(token, audience=self.audience)
        except tokens.TokenError as exc:
            raise resource.Denied(str(exc))
        if self.route_scopes[method] not in claims.get("scope", "").split():
            raise resource.Denied(f"token lacks {self.route_scopes[method]} for {method}")
        chain = tokens.actor_chain(claims)
        return self.app.call(sign_headers(claims["sub"], chain[0] if chain else ""), method, ticket, text)


def build():
    idp, files = world.build()
    idp.clients["research-agent"]["scopes"] |= {"tickets:read", "tickets:write"}
    for user in ("alice", "bob"):
        idp.grant_consent(user, "service-account-research-agent", {"tickets:read"})
    app = InternalApp()
    return idp, files, app, FrontDoor(app)


def login(idp, user):
    return idp.login(user, "assistant-ui", scope="chat tickets:read tickets:write",
                     audience=["research-agent"])


def baseline(app):
    """What happens today: the agent uses the shared bot key, whoever asked."""
    return app.call({"X-Api-Key": "bot-api-key"}, "PUT", "T-1", "closed by agent")


def main():
    print("app4  no-OAuth app behind an identity-aware front door\n")
    idp, files, app, door = build()
    baseline(app)
    print("Today (shared bot key) the app logs:", app.log[-1])
    agent = DelegatingAgent(idp, files)
    token = agent.delegate(login(idp, "alice"), "front-door", "tickets:read")
    print("\nAlice via agent reads T-1:", door.call(token, "GET", "T-1"))
    try:
        door.call(token, "PUT", "T-1", "agent edit")
    except resource.Denied as exc:
        print("Agent tries to edit:", exc)
    try:
        app.call({"X-User": "alice", "X-Actor": "", "X-Proxy-Signature": "forged"}, "GET", "T-1")
    except resource.Denied as exc:
        print("Direct call with forged headers:", exc)
    print("\nApp log now:", app.log[-1])


if __name__ == "__main__":
    main()
