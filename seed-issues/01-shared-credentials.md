---
title: "Gap: agents reach systems with shared service accounts and bot keys"
labels: [identity-gap, tier-1, tier-2, tier-3, component:retire-shared-accounts, maturity:2]
---
Across all three tiers, agents call systems with one shared credential (an identity provider service account, a "bot" API key, or a share login). The target never learns who asked, the credential is usually trusted far beyond any one user, and the audit log says only the account name.

Shown by app1. Done when: an inventory lists every shared credential agents use today, its tier, and the replacement pattern (app2/app3, app4 or app5).
