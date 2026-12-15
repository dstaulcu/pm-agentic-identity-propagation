# app5 (tier 3, no clean path): legacy file shares behind a policy gateway

**What you see:** Alice's agent reads a finance workbook from an SMB-style share; Bob's is refused
before the share is touched. The share's own log shows only the gateway's credential, and the
gateway's audit shows `alice, via research-agent`.

**Why a gateway:** SMB shares, Kerberos-era services and most file servers can't take an OAuth
token, so the user can't travel the last hop. The gateway is the last place the user is known.
It validates the delegated token (audience `file-share-gateway`), finds the policy for the path by
longest-prefix match on the DFS path, decides on the user's groups and the acting agent, and only
then uses the share's own credential. Unmapped paths are denied by default.

```mermaid
sequenceDiagram
    participant Agent as Research agent
    participant GW as File share gateway<br/>(policy enforcement)
    participant Reg as Policy registry<br/>(DFS prefix -> groups)
    participant Share as SMB share<br/>(one service credential)
    Agent->>GW: delegated token (sub = alice, act = research-agent)<br/>read \\corp\dfs\finance\q4.xlsx
    GW->>Reg: longest-prefix match on the path
    Reg-->>GW: finance group
    Note over GW: alice in finance? actor allowed?<br/>audit: alice via research-agent
    GW->>Share: read with the gateway's share credential
    Share-->>GW: workbook
    GW-->>Agent: workbook
```

This is the pattern behind [File Share Gateway](https://github.com/dstaulcu/file-share-gateway).
