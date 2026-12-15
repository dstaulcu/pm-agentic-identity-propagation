---
title: "Gap: tokens don't say an agent was involved (delegation vs impersonation)"
labels: [identity-gap, tier-1, component:agent-delegation, maturity:2]
---
Plain token exchange keeps the user but hides the agent: RFC 8693 calls this impersonation. Tools can't apply agent-specific rules, and logs can't tell a person's click from an agent's action.

Pattern: `actor_token` plus the `act` claim (RFC 8693 4.1), shown by app3. In Keycloak this is a preview (`token-exchange-delegation`, with `parameterized-scopes` and fine-grained admin permissions V2), per its token exchange guide read December 2026.

- [ ] Track Keycloak's delegation feature to supported status
- [ ] Decide an interim: a signed actor header at a gateway (app4/app5) or a custom claim mapper
