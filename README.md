# Agentic Identity Propagation: interactive tracker

**▶ Live page: https://dstaulcu.github.io/pm-agentic-identity-propagation/**

[![The Wall view with a card open: readiness gauge, journey stage, next best bets, and the drawer showing the card's tag and what good looks like](docs/screenshot.png)](https://dstaulcu.github.io/pm-agentic-identity-propagation/)

*Wall view with the "Down-scoped token exchange" card open. Every card shows its tag, what good looks like, and the issues that move it forward.*

**When an AI agent does something for you, the system on the other end should know it was you, and that an agent did it.** Today it usually doesn't: agents call tools with a shared service account, or forward whatever token they were given. This repo is a board of the 21 building blocks that fix that, across five rings (foundations, the three kinds of app, and other networks), with five small runnable apps that show the patterns. It uses the same board as the [PM agentic AI framework](https://github.com/dstaulcu/pm-agentic-ai-framework): one self-contained HTML file, driven by GitHub issues.

| For | It gives you |
|---|---|
| **A room full of PMs** | A projector-ready board: a readiness gauge, the current journey stage (from "Shared accounts" to "Everywhere"), and the gaps that matter most. |
| **Contributors** | The right `#technique/…` tag for an email, Jira issue or Confluence page about this work, so it rolls up to a card. |
| **Engineers** | Five sample apps in plain Python, one per pattern, with tests. No installs. |
| **Maintainers** | State that comes from GitHub issues: close an issue and the board moves. |

> **Starting values.** A card at *Idea / prototype* means a sample app in this repo shows the pattern; nothing is deployed yet. Set real maturity, targets and what is running in `data/components.json`.

### What we're playing for
Every agent action carries the person who asked and the agent that acted, all the way to the system that does the work. Access stays as narrow as the person's own, each token is good for one tool for a few minutes, and the log reads "Alice, via the research agent" instead of "service account". The overview infographic prompt is in [docs/infographics](docs/infographics/README.md) (issue #15).

## Open it
| How | Steps |
|---|---|
| **Live** | https://dstaulcu.github.io/pm-agentic-identity-propagation/ (rebuilt on every push, issue change and nightly by `.github/workflows/pages.yml`; needs Settings → Pages → Source: GitHub Actions). The page is public even though the repo is private. After a deploy, hard-refresh (Ctrl+F5): Pages caches for 10 minutes. |
| **Download from Actions** | Actions → latest **build-site** run → download the `site` artifact → open `index.html` (no server needed). |
| **Build locally** | `node scripts/build.mjs`, then open `dist/index.html` by double-click. |
| **Host it** | Copy `dist/index.html` to any static host, file share or GHES Pages. One file, no network calls. |
| **Dev mode** | `python -m http.server 8765`, open `http://localhost:8765` (only when editing `src/`). |
| **Releases** | Tagged `vX.Y.Z` on GitHub; what changed is in [CHANGELOG.md](CHANGELOG.md). |

The board works exactly like the framework's: **Wall**, **Map** and **Glossary** views, color by maturity, gap or open work, `Ctrl K` to jump anywhere, `?` for shortcuts, and a phone layout. The [handbook](docs/handbook.md) has the five-minute tour.

## What changes for you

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
| **1. Already uses OAuth through your IdP** | Agents use a service account or forward the user's full token; no agent-sized tokens | Exchange the user's token per hop for a short, narrow, tool-specific one, naming the agent | [app2](app2-downscoped-exchange/), [app3](app3-delegation/) |
| **2. No OAuth at all** | Agents use a shared "bot" API key | Put an identity-aware front door before the app; it passes the user and agent on | [app4](app4-no-oauth-front-door/) |
| **3. No clean path** (SMB file shares and the like) | One service login reaches everything | A policy gateway decides for the user, then uses the share's own login; its log keeps the user | [app5](app5-legacy-gateway/) |

[app1](app1-shared-credential/) is the shared-credential baseline all three tiers start from.

**Clients in other networks** with separate identity realms add one more step before any tier: carrying the user across the realm boundary. See the cross-realm section of the [reference IdP notes](docs/keycloak.md#clients-in-other-networks-with-separate-realms).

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
    participant IdP as Identity provider (IdP)
    participant Tool as Tool / API<br/>(enforcement point)
    participant PDP as Policy decision point
    User->>UI: sign in (OIDC, auth code + PKCE)
    UI->>Agent: user token (aud = agent)
    Agent->>IdP: token exchange: subject = user token,<br/>actor = agent token, audience = tool, scope = narrow
    IdP-->>Agent: token: sub = user, act = agent, aud = tool
    Agent->>Tool: call with that token
    Note over Tool: checks audience and scope
    Tool->>PDP: may this user, via this agent,<br/>do this action on this resource?
    PDP-->>Tool: permit or deny
    Note over Tool: enforces the decision,<br/>logs user and agent
    Tool-->>Agent: result
```

The rule of thumb: **never reuse a token across a hop; exchange it.** Each hop gets a token minted for the next service only, with no more scope than the step needs, naming both the person and the agent.

### Who decides: the policy decision point

A token says **who** is asking: the person and the agent acting for them. It doesn't say whether this particular call is allowed. That is the job of a **policy decision point (PDP)**: one service that answers "may this person, through this agent, do this action on this resource?" The apps, front doors and gateways are **policy enforcement points (PEPs)**: they check the token, ask the PDP, and allow or refuse. Keeping the rules in one place means a change of policy doesn't need a change to every app. The terms come from NIST SP 800-162, and the OpenID AuthZEN Authorization API 1.0 standardizes the question a PEP sends; see [docs/standards.md](docs/standards.md#policy-decisions).

## For administrators

- **Any standards-based identity provider (IdP); Keycloak is the reference.** The patterns rest on OAuth standards (RFC 8693 token exchange above all), not on one product. In Keycloak, standard token exchange (app2) is supported and delegation with an actor (app3) is still a preview. What to switch on there, and the limits, are in [docs/keycloak.md](docs/keycloak.md); check the same features in the IdP you run.
- **What to require of every tool:** validate the token's audience, accept no token meant for someone else, check scope, and log the subject and the actor chain.
- **One place for policy decisions:** run a PDP that every app, front door and gateway asks before it lets an agent's call through. They enforce; it decides, and it logs each decision with the person and the agent.
- **Tier 1 apps (OAuth through your IdP):** make the agent a confidential client allowed to exchange tokens, list the tools it may reach as audiences, and give exchanged tokens a short lifetime (app2).
- **Tier 2 apps (no OAuth):** front each with an identity-aware proxy as its only entrance, and swap the shared bot key for signed user and agent headers or mutual TLS on that link (app4).
- **Tier 3 resources (SMB/DFS shares, Kerberos-only services):** put a gateway in front, enforcing the PDP's decisions, so the user is known up to the last hop and the audit record survives (app5, File Share Gateway).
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

### How state gets on the board
1. **Issues → board.** Label an issue `component:<id>`. `.github/workflows/build-site.yml` syncs issues to `data/issues.json` and rebuilds the page on push, on issue changes and nightly.
2. **Maturity is derived.** `maturity:1`/`2`/`3` on an issue means "closing this takes the card to that level". A card's maturity is the highest level among its closed such issues, or its baseline in `data/components.json` if higher.
3. **Hand-edited in `data/components.json`:** rings, cards, tags, targets, what is running (`expressions`), requirements and success criteria. `data/journey.json` holds the five stages.
4. **Checks:** `node scripts/check-tags.mjs` (every card has a well-formed `<facet>/<name>` tag) and `node scripts/check-layout.mjs` (Map placement). New cards need labels: `node scripts/create-labels.mjs`.

### Layout
```
index.html, src/        the board (copied from the PM agentic AI framework, with small changes noted in src/app.js)
data/                   components.json, journey.json, issues.json (generated)
scripts/                build, sync-issues, create-labels, check-tags, check-layout
app1-… to app5-…        sample apps; lab/ is their shared toy identity provider and resource
docs/                   handbook, standards, reference IdP (Keycloak) notes, infographic prompts, screenshot
seed-issues/, tools/    the starter issues and the script that filed them
VERSION, CHANGELOG.md   the release number and what changed in each release (tags are vX.Y.Z)
.github/                tests, build-site and pages workflows, issue forms
```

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
- [Tag Registry](https://github.com/dstaulcu/tag-registry): notes and documents about this work carry the `technique/identity-propagation` tag (proposed in Tag Registry), so related work can be found from any of these projects. It is also this board's project tag, added by **Copy tags**.

## Known gaps
- Card maturity reflects sample apps, not deployments. Replace it with what is actually running.
- The page was checked in a headless browser at 1280×800 and 390×844, not on real devices.
- Mermaid diagrams render on github.com in a browser; the GitHub mobile app may show them as code.
