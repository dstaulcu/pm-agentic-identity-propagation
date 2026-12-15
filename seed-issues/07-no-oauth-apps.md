---
title: "Gap: internal apps with no OAuth at all"
labels: [identity-gap, tier-2, component:front-door-proxy, component:signed-identity-headers, maturity:2]
---
These apps have their own logins and roles; agents reach them with a shared bot key. Pattern: an identity-aware front door as the app's only entrance, passing the user and agent as signed headers (or over mutual TLS), shown by app4.

- [ ] List the tier 2 apps agents need, and whether each can trust headers or needs an adapter
- [ ] Pick the front door product (oauth2-proxy, an API gateway with an identity provider plugin, other)
- [ ] Plan retiring each bot key once its front door is live
