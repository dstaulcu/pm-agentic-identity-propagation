---
title: "Gap: no record that a user let an agent act for them, or how far"
labels: [identity-gap, component:delegation-consent, maturity:2]
---
Nothing today captures "Alice lets the research agent read files for her until Friday". Without it, any agent with exchange rights can act for any user who signed in.

RFC 8693 offers `may_act`; app3 uses a simple consent table that also caps scope. Questions: where consent lives (IdP, policy engine, the agent platform), how it expires, how a user sees and revokes it.
