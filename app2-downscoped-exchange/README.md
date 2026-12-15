# app2 (tier 1): down-scoped agent session tokens for Keycloak apps

**For apps that already use Keycloak OAuth** but have no agent-appropriate tokens: today the agent
either uses a service account (app1) or forwards the user's full token.

**What you see:** forwarding the user's token is refused by a tool that checks its audience. Then the
agent exchanges it properly: Alice reads her forecast, Bob is refused it, and the audit names each of them.

## The shortcut that doesn't work: token passthrough

The user's token was minted for the agent (`aud=research-agent`) with every scope the user granted.
A tool that accepts it is skipping its audience check, and could replay it anywhere else that does the
same. The MCP authorization spec forbids it: an MCP server "MUST NOT pass through the token it received
from the MCP client".

## The fix: exchange per hop (RFC 8693)

Before calling a tool, the agent trades the user's token at Keycloak for a new one that is *for that
tool only* (`audience=files-api`), carries *only the scope the step needs* (`scope=files:read`), and
lasts *only a short agent session* (120 seconds here, and never longer than the user's own token).

```mermaid
sequenceDiagram
    actor Alice
    participant Agent as Research agent<br/>(confidential client)
    participant IdP as Keycloak
    participant Tool as Files API
    Alice->>Agent: token (aud = research-agent, scope = chat files:read)
    Agent-->>Tool: passthrough? refused: wrong audience
    Agent->>IdP: grant_type = token-exchange<br/>subject_token = Alice's token<br/>audience = files-api, scope = files:read
    Note over IdP: requester in subject aud?<br/>audience allowed for this client?<br/>scope only narrows, short lifetime
    IdP-->>Agent: sub = alice, aud = files-api,<br/>scope = files:read, expires in 120 s
    Agent->>Tool: new token
    Note over Tool: aud ok, scope ok, alice owns the file
    Tool-->>Agent: forecast
```

**Still missing:** nothing in the token says an agent was involved. RFC 8693 calls this
*impersonation*. This is what Keycloak's supported standard token exchange gives you today
(see [docs/keycloak.md](../docs/keycloak.md)). [app3](../app3-delegation/) adds the agent.

Errors it demonstrates: `invalid_target` for an audience the agent may not reach, `invalid_scope` when
the agent asks for more than the user had, and refusal of a token not issued to the agent.
