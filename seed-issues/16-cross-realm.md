---
title: "Gap: clients in other networks with their own, separate identity realms"
labels: [identity-gap, cross-realm, component:identity-chaining, component:identity-brokering, component:partner-key-trust, maturity:2]
---
Some clients sit in other networks with separate identity realms. Their users and agents arrive with tokens our realm didn't issue, so none of the in-realm patterns (app2 to app5) apply until the identity is carried across the realm boundary without falling back to a shared account.

Candidate patterns, checked against primary sources December 2026:

- **Identity and authorization chaining across domains** (IETF draft-ietf-oauth-identity-chaining-17, in the RFC Editor queue): the client exchanges its token at its home realm (RFC 8693) for a signed JWT authorization grant whose audience is our authorization server, then presents it to our server with the RFC 7523 `jwt-bearer` grant and receives a local token. User and agent stay named across the hop.
- **Keycloak external-to-internal exchange:** Keycloak's token exchange guide describes this as standard token exchange combined with the JWT authorization grant. Check whether that grant is supported or preview in the version we run.
- **Identity brokering / federation** (Keycloak identity providers): the partner realm is configured as a trusted IdP and users are linked to local accounts. Suited to people signing in; less suited to agents calling machine-to-machine.

Questions to settle per partner network:
- [ ] Which realm is authoritative for the user, and how partner users map to local accounts and groups
- [ ] Whether the partner's tokens can carry the agent (`act`) and how that maps to our side
- [ ] Trust setup: key discovery (JWKS) versus pinned keys, and how keys rotate
- [ ] Network path between realms (can our server fetch their metadata, or must keys be exchanged offline?)
- [ ] A sample app (app6) with two toy realms showing the chaining flow
