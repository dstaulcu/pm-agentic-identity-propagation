"""A toy authorization server that speaks the RFC 8693 token exchange shapes.

Rules modelled on Keycloak's standard token exchange (docs/keycloak.md):
- only confidential clients may exchange,
- the subject token's `aud` must include the requesting client,
- the requested audience must be one the client may reach (else invalid_target),
- scope can only narrow, never widen.
Delegation (`actor_token` and the `act` claim) follows RFC 8693 section 4.1
and is gated by a `may_act`-style consent table. In Keycloak this part is a
preview feature as of late 2026.
"""
import time
import uuid

from . import tokens

GRANT_TOKEN_EXCHANGE = "urn:ietf:params:oauth:grant-type:token-exchange"
TT_ACCESS = "urn:ietf:params:oauth:token-type:access_token"
ISSUER = "https://idp.example.test/realms/demo"


class OAuthError(Exception):
    def __init__(self, error: str, description: str):
        super().__init__(f"{error}: {description}")
        self.error = error
        self.description = description


class ToyIdP:
    def __init__(self, key: bytes = tokens.DEMO_KEY, lifetime: int = 300):
        self.key = key
        self.lifetime = lifetime
        self.users = {}     # username -> {"groups": [...]}
        self.clients = {}   # client_id -> config dict
        self.consents = {}  # username -> {actor_sub: set(scopes)}

    # ---- setup -------------------------------------------------------
    def add_user(self, username, groups=()):
        self.users[username] = {"groups": list(groups)}

    def add_client(self, client_id, secret=None, *, audiences=(), scopes=(), exchange=False,
                   exchange_lifetime=None):
        self.clients[client_id] = {
            "exchange_lifetime": exchange_lifetime or self.lifetime,  # short agent sessions
            "secret": secret,                 # None = public client
            "audiences": set(audiences),      # where its exchanged tokens may go
            "scopes": set(scopes),
            "exchange": exchange,             # "Standard token exchange" switch
        }

    def grant_consent(self, username, actor_sub, scopes):
        """The user lets an agent act for them, for these scopes only."""
        self.consents.setdefault(username, {})[actor_sub] = set(scopes)

    # ---- issuing -----------------------------------------------------
    def _mint(self, claims, lifetime=None):
        now = int(time.time())
        base = {"iss": ISSUER, "iat": now, "exp": now + (self.lifetime if lifetime is None else lifetime), "jti": str(uuid.uuid4())}
        base.update(claims)
        return tokens.sign(base, self.key)

    def login(self, username, client_id, scope, audience):
        """Stand-in for a finished authorization code + PKCE login."""
        user = self.users[username]
        return self._mint({"sub": username, "azp": client_id, "aud": audience,
                           "scope": scope, "groups": user["groups"]})

    def client_credentials(self, client_id, secret, scope="", audience=None):
        self._auth_client(client_id, secret)
        claims = {"sub": f"service-account-{client_id}", "azp": client_id, "scope": scope,
                  "aud": audience or client_id, "groups": []}
        return self._mint(claims)

    def _auth_client(self, client_id, secret):
        client = self.clients.get(client_id)
        if not client or client["secret"] is None or client["secret"] != secret:
            raise OAuthError("invalid_client", "unknown client or bad secret")
        return client

    # ---- RFC 8693 token endpoint ------------------------------------
    def token_exchange(self, form: dict, client_id: str, client_secret: str) -> dict:
        client = self._auth_client(client_id, client_secret)
        if form.get("grant_type") != GRANT_TOKEN_EXCHANGE:
            raise OAuthError("unsupported_grant_type", "expected token-exchange")
        if not client["exchange"]:
            raise OAuthError("unauthorized_client", "token exchange is not enabled for this client")
        if not form.get("subject_token") or form.get("subject_token_type") != TT_ACCESS:
            raise OAuthError("invalid_request", "subject_token and an access_token subject_token_type are required")
        try:
            subject = tokens.verify(form["subject_token"], self.key)
        except tokens.TokenError as exc:
            raise OAuthError("invalid_request", f"subject_token rejected: {exc}")
        if client_id not in tokens.audiences(subject):
            raise OAuthError("invalid_request", "subject_token was not issued for the requesting client")

        requested_aud = form.get("audience")
        if not requested_aud or requested_aud not in client["audiences"]:
            raise OAuthError("invalid_target", f"client may not obtain tokens for {requested_aud!r}")

        have = set(subject.get("scope", "").split())
        want = set(form.get("scope", "").split()) or have
        if not want <= (have & client["scopes"]):
            raise OAuthError("invalid_scope", "scope can only narrow, never widen")

        claims = {"sub": subject["sub"], "azp": client_id, "aud": requested_aud,
                  "scope": " ".join(sorted(want)), "groups": subject.get("groups", [])}

        if form.get("actor_token"):
            if form.get("actor_token_type") != TT_ACCESS:
                raise OAuthError("invalid_request", "actor_token_type is required with actor_token")
            try:
                actor = tokens.verify(form["actor_token"], self.key)
            except tokens.TokenError as exc:
                raise OAuthError("invalid_request", f"actor_token rejected: {exc}")
            allowed = self.consents.get(subject["sub"], {}).get(actor["sub"])
            if allowed is None:
                raise OAuthError("invalid_request", f"{subject['sub']} has not let {actor['sub']} act for them")
            if not want <= allowed:
                raise OAuthError("invalid_scope", "requested scope exceeds what the user consented to")
            act = {"sub": actor["sub"]}
            if subject.get("act"):              # keep the earlier chain, RFC 8693 4.1
                act["act"] = subject["act"]
            claims["act"] = act
        elif subject.get("act"):
            claims["act"] = subject["act"]      # never silently drop a recorded actor

        # Never outlive the subject token; agent sessions can be shorter still.
        lifetime = max(0, min(client["exchange_lifetime"], int(subject["exp"] - time.time())))
        token = self._mint(claims, lifetime)
        return {"access_token": token, "issued_token_type": TT_ACCESS, "token_type": "Bearer",
                "expires_in": lifetime, "scope": claims["scope"]}
