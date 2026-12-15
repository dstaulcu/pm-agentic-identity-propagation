---
title: "Gap: OAuth apps have no agent-sized, down-scoped session tokens"
labels: [identity-gap, tier-1, component:token-exchange, component:short-lived-tokens, maturity:2]
---
Apps already on OAuth through the identity provider only see full user tokens or service-account tokens. Agents need tokens that are for one tool (audience), cover one step (scope) and last minutes, not hours.

Pattern: RFC 8693 token exchange per hop at the identity provider (in Keycloak, the reference IdP: standard token exchange, supported). Shown by app2.

- [ ] Agent backend registered as a confidential client allowed to exchange tokens
- [ ] Each tool registered as a reachable audience; UI tokens carry the agent in `aud`
- [ ] Short lifetime for exchanged tokens decided (lab uses 120 s)
- [ ] Scopes per tool defined so agents can ask for read-only where that's enough
