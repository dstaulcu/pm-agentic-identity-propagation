---
title: "Gap: audit can't link an agent's action back to the person across hops"
labels: [identity-gap, component:subject-actor-audit, maturity:2]
---
Even when identity reaches a tool, each system logs differently and agent-to-agent hops are invisible. We need one record shape: subject, current actor, earlier actors, client, audience, decision, and a correlation id that follows the request.

app3 logs the `act` chain; app4 and app5 show the gateway's log as the bridge to systems that can't log the user. Follow-up: a Splunk search that joins gateway and IdP events by token id.
