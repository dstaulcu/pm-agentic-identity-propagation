# Standards and terms

Plain-language notes, checked against the primary sources linked below (December 2026).

## Terms

- **Subject:** the person (or system) the request is on behalf of. `sub` in a token.
- **Actor:** the party doing the work for the subject, here an agent. RFC 8693's `act` claim.
- **Impersonation:** the actor gets the subject's rights and is indistinguishable from the subject (RFC 8693 section 1.1). app2.
- **Delegation:** the actor keeps its own identity and acts as an agent for the subject; the token can name both (RFC 8693 section 1.1). app3.
- **Audience:** who a token is for. `aud`. A service must refuse tokens not meant for it.
- **Token passthrough:** forwarding a token received from one party to another service unchanged. app2.
- **Confused deputy:** a privileged service tricked into using its own power for someone who lacks it. app1.

## OAuth 2.0 Token Exchange, RFC 8693

<https://www.rfc-editor.org/rfc/rfc8693.html>

- `grant_type=urn:ietf:params:oauth:grant-type:token-exchange`
- Required: `subject_token`, `subject_token_type`. Optional: `actor_token` (then `actor_token_type` is required), `audience` and `resource` (each may repeat), `scope`, `requested_token_type`.
- Token types used here: `urn:ietf:params:oauth:token-type:access_token` (also `refresh_token`, `id_token`, `jwt`, `saml1`, `saml2`).
- Response: `access_token`, `issued_token_type`, `token_type` (all required), `expires_in` (recommended), `scope` (required if it differs from what was asked), optional `refresh_token`.
- `invalid_target` when the server can't issue a token for the requested audience or resource.
- `act` claim: the current actor; nested `act` records earlier actors. Only top-level claims and the current actor should drive access control (section 4.1).
- `may_act` claim: says which party may act for the subject (section 4.4). app3's consent table plays this role.

## Model Context Protocol authorization

<https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization>

- Built on OAuth 2.1 (draft), with RFC 8414 server metadata, RFC 9728 protected resource metadata and RFC 7591 dynamic client registration.
- Clients must send RFC 8707 `resource` indicators naming the MCP server.
- MCP servers must accept only tokens issued for them, and "MUST NOT pass through the token it received from the MCP client" to upstream APIs; an upstream call needs a separate token.

## Resource Indicators, RFC 8707

<https://www.rfc-editor.org/rfc/rfc8707.html>: lets a client name the target service so the token can be bound to it. Keycloak's token exchange uses `audience` instead (see [keycloak.md](keycloak.md)).
