---
title: "Gap: Keycloak doesn't accept the `resource` parameter that MCP clients must send"
labels: [identity-gap, tier-1, component:mcp-resource-server, maturity:2]
---
The MCP authorization spec requires clients to send RFC 8707 `resource` (the MCP server's URL) in authorization and token requests. Keycloak's token exchange guide (read December 2026) says it does not yet support `resource`; it uses `audience`.

Decide how MCP servers map to Keycloak audiences (one client per MCP server, named by its canonical URL?) and test what Keycloak does when `resource` is sent anyway.
