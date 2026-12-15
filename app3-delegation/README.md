# app3 (tier 1): delegation, so the token names the user *and* the agent

**What you see:** the tool's audit says `alice, via research-agent`, and for a two-agent hop
`alice, via summary-agent, via research-agent`. Without Alice's consent, no token is issued.

**How:** the agent sends two tokens to the token exchange: the user's (`subject_token`) and its
own (`actor_token`). The issued token keeps `sub = alice` and adds an `act` claim naming the
agent. When the agent hands work to a sub-agent, the next exchange nests the earlier actor
inside (`act.act`). Per RFC 8693 section 4.1, only the user and the *current* actor should drive
access decisions; earlier actors are for the record.

```mermaid
sequenceDiagram
    actor Alice
    participant RA as Research agent
    participant SA as Summary agent
    participant IdP as Identity provider
    participant Tool as Files API
    Alice->>RA: token (aud = research-agent)
    RA->>IdP: exchange: subject = Alice, actor = research-agent<br/>audience = summary-agent
    Note over IdP: Has Alice let research-agent act for her?<br/>Within the scope she agreed to?
    IdP-->>RA: sub = alice, act = {sub: research-agent}
    RA->>SA: hand off with that token
    SA->>IdP: exchange: subject = that token, actor = summary-agent<br/>audience = files-api
    IdP-->>SA: sub = alice, act = {summary-agent, act: {research-agent}}
    SA->>Tool: call
    Note over Tool: decides on alice + current actor,<br/>logs the whole chain
```

Consent here is a simple table (`grant_consent`), standing in for RFC 8693's `may_act` claim or a
policy at the IdP. Delegation never lifts the user's own rights: Bob still can't read Alice's file.

Keycloak note: delegation with `actor_token` and `act` is a preview feature as of late 2026
(see [docs/keycloak.md](../docs/keycloak.md)).

The same delegated token is what [app4](../app4-no-oauth-front-door/) and [app5](../app5-legacy-gateway/)
carry to systems that cannot take OAuth themselves.
