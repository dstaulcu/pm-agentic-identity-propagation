# app4 (tier 2): an identity-aware front door for apps with no OAuth

**For apps that have their own users and roles but no OAuth at all.** Today agents reach them with a
shared "bot" API key, so every agent action looks like the bot, with the bot's (usually wide) rights.

**What you see:** Alice's agent reads a ticket; its attempt to edit is stopped at the front door
because the agent session only has read scope; forged headers sent straight to the app are refused;
the app's own log reads `alice via research-agent`.

**How:** an identity-aware proxy (for example oauth2-proxy, or an API gateway with a Keycloak plugin)
becomes the app's only way in. It validates the delegated token (audience `front-door`), maps routes to
scopes, and passes the user and the agent to the app as headers signed with a key only the two share
(mutual TLS on that link works too). The app's only change: trust signed headers instead of the API key,
then map the user to its own account and apply its own roles.

```mermaid
sequenceDiagram
    participant Agent as Research agent
    participant IdP as Keycloak
    participant Door as Front door<br/>(identity-aware proxy)
    participant App as Internal app<br/>(own users, no OAuth)
    Agent->>IdP: exchange: subject = Alice, actor = agent,<br/>audience = front-door, scope = tickets:read
    IdP-->>Agent: sub = alice, act = research-agent
    Agent->>Door: GET /tickets/T-1 with that token
    Note over Door: aud ok? route needs tickets:read?
    Door->>App: X-User: alice, X-Actor: research-agent, signed
    Note over App: signature ok, alice has role reader,<br/>log: alice via research-agent
    App-->>Agent: ticket
```

Two layers of limits: the agent can never exceed the *scope* of its session (checked at the door), and
the user can never exceed their *roles* in the app (checked by the app).
