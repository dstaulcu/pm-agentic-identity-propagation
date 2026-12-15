---
title: "Gap: tools that accept forwarded user tokens (token passthrough)"
labels: [identity-gap, tier-1, component:no-passthrough, maturity:2]
---
Some agents forward the user's own token to tools, which only works when the tool skips its audience check. Any such tool also accepts replayed tokens meant for others. The MCP authorization spec forbids passthrough for MCP servers.

Shown by app2. Done when: each tool agents call is checked for audience validation, and passthrough paths are replaced by exchange.
