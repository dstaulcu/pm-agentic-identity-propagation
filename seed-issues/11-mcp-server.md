---
title: "Sample app: an MCP server as a proper resource server"
labels: [sample-app, tier-1, component:mcp-resource-server]
---
Show an MCP server that publishes protected resource metadata (RFC 9728), answers 401 with `WWW-Authenticate`, accepts only tokens for itself, and exchanges for a separate token before calling an upstream API instead of passing the client's token through.
