# Keycloak reference configuration

Keycloak is the reference identity provider because it is what the work environment runs. Facts
below are from Keycloak's token exchange guide, <https://www.keycloak.org/securing-apps/token-exchange>,
read December 2026. Check it against the version you run.

## What is supported

| Need | Keycloak | Sample |
| --- | --- | --- |
| Exchange a user's token for a tool-specific one, same user | **Standard token exchange (V2): supported**, on by default at the server | app2 |
| Narrow audience | `audience` parameter (may repeat) | app2 |
| Narrow scope | `scope` parameter | app2 |
| Name the target by URL (`resource`, RFC 8707) | **Not supported yet**; use `audience` | n/a |
| Delegation with `actor_token` and the `act` / `may_act` claims | **Preview only**: needs the `token-exchange-delegation` feature plus `parameterized-scopes` and fine-grained admin permissions V2 | app3 |
| Impersonation in the RFC sense across users | Not in standard V2; legacy V1 preview only | n/a |
| External token in, internal token out | Standard V2 together with the JWT authorization grant | later issue |
| Internal token out to an external provider | Not in V2; use identity brokering | later issue |

## Rules the lab copies

- The requesting client must be **confidential**; public clients can't exchange.
- Turn on **Standard token exchange** on that client.
- The subject token must list the requesting client in its `aud` (unless it was issued to that client). In the lab, the UI's login token is for `research-agent` for this reason.
- A request for an audience the client can't reach is rejected (the lab returns `invalid_target`).

## Mapping the lab to a realm

| Lab | Keycloak |
| --- | --- |
| `assistant-ui` | public client used by the chat UI (auth code + PKCE) |
| `research-agent` | confidential client, Standard token exchange on, audience mapper so UI tokens include it |
| `files-api`, `file-share-gateway` | clients representing the tools, reachable as audiences from `research-agent` |
| user groups (`finance`, `engineering`) | realm groups with a group membership mapper on the exchanged token |
| `grant_consent` | delegation preview's `may_act` handling, or a policy you own until it is supported |

A runnable Keycloak realm export and docker-compose are tracked as a starter issue.
