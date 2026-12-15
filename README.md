# Agentic Identity Propagation

**When an AI agent does something for you, the system on the other end should know it was you, and that an agent did it.**

Today it usually doesn't. Agents call tools with a shared service account, or forward whatever token they were given, so the tool either sees nobody or sees you with far more power than the task needs. This project tracks those gaps and shows, with five small runnable apps, how to move from the broken patterns to modern ones.

![Overview infographic](docs/infographics/overview.png)
<sub>Image to come: the prompt is in [docs/infographics](docs/infographics/README.md).</sub>

## For everyone: what changes for you

| Today | With identity propagation |
| --- | --- |
| The agent can open files *you* can't, because it uses one powerful shared account. | The agent can only do what *you* are allowed to do. |
| Logs say "service account did it". Nobody can tell who asked. | Logs say "Alice, through the research agent". |
| A token leaked from one tool works at others. | Each tool gets its own short-lived, narrow token. |
| You never said the agent could act for you. | The agent acts for you only where you agreed, and only that far. |

## Three kinds of app, three ways forward

Every app an agent needs to reach falls into one of three tiers, and each has its own path to modern.

| Tier | Today | Way forward | Sample |
| --- | --- | --- | --- |
| **1. Already uses Keycloak OAuth** | Agents use a service account or forward the user's full token; no agent-sized tokens | Exchange the user's token per hop for a short, narrow, tool-specific one, naming the agent | [app2](app2-downscoped-exchange/), [app3](app3-delegation/) |
| **2. No OAuth at all** | Agents use a shared "bot" API key | Put an identity-aware front door before the app; it passes the user and agent on | [app4](app4-no-oauth-front-door/) |
| **3. No clean path** (SMB file shares and the like) | One service login reaches everything | A policy gateway decides for the user, then uses the share's own login; its log keeps the user | [app5](app5-legacy-gateway/) |

[app1](app1-shared-credential/) is the shared-credential baseline all three tiers start from.

**Clients in other networks** with separate identity realms add one more step before any tier: carrying the user across the realm boundary. See [docs/keycloak.md](docs/keycloak.md#clients-in-other-networks-with-separate-realms).

## The five sample apps

Each app is a few dozen lines of plain Python with no installs. Run one and read its output; each folder's README has the picture.

| App | Tier | What it shows |
| --- | --- | --- |
| [app1](app1-shared-credential/) | All (baseline) | Bob reads Alice's file through the agent; the log can't say who asked. |
| [app2](app2-downscoped-exchange/) | 1 | Passthrough is refused; token exchange gives a 2-minute, one-tool, narrow token; the tool sees the real user. |
| [app3](app3-delegation/) | 1 | The token names user *and* agent, chains across agent hops, and needs the user's consent. |
| [app4](app4-no-oauth-front-door/) | 2 | A front door turns a delegated token into signed headers a no-OAuth app can trust. |
| [app5](app5-legacy-gateway/) | 3 | A gateway keeps the user known at SMB-style shares that only take one service login. |

```bash
python app2-downscoped-exchange/app.py   # run one
python run_tests.py                       # run every app's tests
```

## How it works

```mermaid
sequenceDiagram
    actor User
    participant UI as Assistant UI
    participant Agent as Agent backend
    participant IdP as Identity provider (Keycloak)
    participant Tool as Tool / API
    User->>UI: sign in (OIDC, auth code + PKCE)
    UI->>Agent: user token (aud = agent)
    Agent->>IdP: token exchange: subject = user token,<br/>actor = agent token, audience = tool, scope = narrow
    IdP-->>Agent: token: sub = user, act = agent, aud = tool
    Agent->>Tool: call with that token
    Note over Tool: checks audience and scope,<br/>decides on user + current actor,<br/>logs both
    Tool-->>Agent: result
```

The rule of thumb: **never reuse a token across a hop; exchange it.** Each hop gets a token minted for the next service only, with no more scope than the step needs, naming both the person and the agent.

## For administrators

- **Reference identity provider: Keycloak.** Standard token exchange (app2) is a supported feature; delegation with an actor (app3) is still a preview. What to switch on, and the limits, are in [docs/keycloak.md](docs/keycloak.md).
- **What to require of every tool:** validate the token's audience, accept no token meant for someone else, check scope, and log the subject and the actor chain.
- **Tier 1 apps (Keycloak OAuth):** make the agent a confidential client with standard token exchange, list the tools it may reach as audiences, and give exchanged tokens a short lifetime (app2).
- **Tier 2 apps (no OAuth):** front each with an identity-aware proxy as its only entrance, and swap the shared bot key for signed user and agent headers or mutual TLS on that link (app4).
- **Tier 3 resources (SMB/DFS shares, Kerberos-only services):** put a policy gateway in front so the user is known up to the last hop and the audit record survives (app5, File Share Gateway).
- **Partner networks with separate realms:** trust the partner realm's keys and accept its signed grants, or broker its users, rather than issuing it a shared account (docs/keycloak.md).
- **What to retire everywhere:** shared service accounts and bot keys that can reach everything (app1), and any tool that accepts tokens without an audience check (app2).
- **Tracking the gaps:** each gap is an issue labelled `identity-gap`; use the *Identity gap report* form to add one from your environment.

## For developers

- `lab/` is the shared toy: `tokens.py` (HS256 JWTs with a demo key), `idp.py` (an in-memory authorization server that follows RFC 8693 request and response shapes and the Keycloak rules noted in the file), `resource.py` (a document API with an audit log), `world.py` (two users, a UI, an agent, files).
- The apps import the lab by path, so there is nothing to install. Python 3.9 or newer.
- Each app has `test_*.py`; `python run_tests.py` runs them all in separate processes (the apps share module names). CI runs the same on every push.
- The lab is for teaching. Real deployments use asymmetric keys published as JWKS, a real IdP, and TLS everywhere.
- Standards and terms: [docs/standards.md](docs/standards.md). Infographic prompts and diagrams: [docs/infographics](docs/infographics/README.md).
- Want another pattern? Open a *Sample app request*. Next candidates are in the starter issues.

```mermaid
sequenceDiagram
    participant App as appN/app.py
    participant World as lab/world.py
    participant IdP as lab/idp.py
    participant Files as lab/resource.py
    App->>World: build()
    World->>IdP: users, clients, consents
    World->>Files: documents and owners
    App->>IdP: login / client_credentials / token_exchange
    App->>Files: read(token, path)
    Files-->>App: text or Denied, plus an audit entry
```

## Related projects

- [File Share Gateway](https://github.com/dstaulcu/file-share-gateway): a policy gateway in front of DFS/SMB shares for agent workflow steps. app5 is a miniature of its pattern.
- [PM agentic AI framework](https://github.com/dstaulcu/pm-agentic-ai-framework): the wider framework this work area sits in.
- [Tag Registry](https://github.com/dstaulcu/tag-registry): notes and documents about this work carry the `identity-propagation` tag, so related work can be found from any of these projects.
