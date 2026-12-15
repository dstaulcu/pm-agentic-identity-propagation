# Overview: from "who did this?" to "Alice, through her agent"

```mermaid
flowchart LR
    subgraph Tiers["Where each app starts"]
      T1[Has OAuth via the IdP,<br/>no agent tokens] -->|app2, app3| X[Exchange per hop]
      T2[No OAuth at all] -->|app4| F[Identity-aware front door] --> X
      T3[No clean path:<br/>SMB file shares] -->|app5| G[Policy gateway] --> X
    end
```

```mermaid
flowchart LR
    subgraph Today
      A1[Person] --> B1[Agent] -->|shared service account| C1[Tool]
      C1 -.->|log: service account| D1[(Audit)]
    end
    subgraph Modern
      A2[Person] --> B2[Agent] -->|exchange per hop| I[Identity provider]
      I -->|token for this tool only:<br/>person + agent, narrow scope| B2
      B2 --> C2[Tool]
      C2 -->|may Alice's agent do this?| P[Policy decision point]
      P -->|permit| C2
      C2 -.->|log: Alice via research agent| D2[(Audit)]
    end
```

## Gemini prompt

Create a clean, modern landscape infographic (16:9) on a white background with a flat vector style,
soft blues and teals, and one warm accent color for warnings. Leave a blank band across the top for a
title to be added later. Split the image into two halves with a thin vertical divider.

Left half, labelled "TODAY" in clear block letters: a person icon, an arrow to a friendly robot icon,
and an arrow to a server icon. On the arrow between robot and server, draw one large master key labelled
"SHARED ACCOUNT". Beside the server, a logbook page showing only "SERVICE ACCOUNT" and a question mark.
A small warning badge reads "WHO ASKED?".

Right half, labelled "MODERN" in clear block letters: the same person, robot and server, plus a shield-shaped
identity provider icon above them. The robot hands a token to the shield and gets back a small ticket
labelled "TOKEN" in clear block letters, stamped with two small portraits (the person and the robot) and a
tag reading "THIS TOOL ONLY". The ticket goes to the server. The logbook beside the server reads
"ALICE VIA AGENT" with a green check mark.

Along the bottom, three short lanes leading into the "MODERN" half, each with a small icon and a label in
clear block letters: a key-card reader labelled "HAS OAUTH", an old door labelled "NO OAUTH", and a stone
vault labelled "FILE SHARES". Each lane ends at the shield, showing all three reaching the same modern flow.
No other text. Keep all lettering large, sharp and spelled exactly as given.
