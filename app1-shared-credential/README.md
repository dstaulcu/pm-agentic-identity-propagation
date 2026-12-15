# app1: the shared-credential baseline

All three tiers start here: a Keycloak app called with a service account, a no-OAuth app called
with a shared API key, or a file share reached with one service login. The effect is the same.

**What you see:** Bob asks the assistant for Alice's finance forecast, and gets it.

**Why:** the agent calls the document store with its own service account. The tool never
learns who asked, so to be useful the service account is allowed to read everything. The
agent becomes a *confused deputy*, and the audit log only says `service-account-research-agent`.

```mermaid
sequenceDiagram
    actor Bob
    participant UI as Assistant UI
    participant Agent as Research agent
    participant Tool as Files API
    Bob->>UI: "Show me the Q4 forecast"
    UI->>Agent: Bob's token (aud = research-agent)
    Agent->>Tool: service-account token (same for every user)
    Note over Tool: Sees only the service account.<br/>Trusted to read everything.
    Tool-->>Agent: Alice's forecast
    Agent-->>Bob: Alice's forecast (should have been refused)
```

Run it: `python app1-shared-credential/app.py` · Test it: `python -m unittest discover -s app1-shared-credential`

Gaps it shows: user lost at the tool, over-privileged shared credential, audit can't attribute.
Where to go next, by tier: [app2](../app2-downscoped-exchange/) and [app3](../app3-delegation/) for
Keycloak OAuth apps, [app4](../app4-no-oauth-front-door/) for apps with no OAuth, [app5](../app5-legacy-gateway/)
for file shares and other systems with no clean path.
