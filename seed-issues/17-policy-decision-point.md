---
title: "Gap: no single policy decision point for agent calls"
labels: [identity-gap, component:policy-decision-point, maturity:2]
---
Tokens now say who is asking (the person, and the agent acting for them), but each app, front door and gateway decides for itself whether the call is allowed, with rules written into its own code. Nobody can see the whole policy, and changing it means changing every app.

Pattern: one policy decision point (PDP) answers "may this person, through this agent, do this action on this resource?" Apps, front doors and gateways become policy enforcement points (PEPs): they validate the token, ask the PDP and enforce the answer. Terms from NIST SP 800-162; the request shape from the OpenID AuthZEN Authorization API 1.0 (subject, action, resource, context; answer: decision). File Share Gateway already has a PDP as one of its parts; app5 still decides inside the gateway.

- [ ] Pick the PDP (a policy engine that speaks the AuthZEN Authorization API, or a thin adapter in front of one)
- [ ] Agree how the acting agent is passed (subject properties or context) so policy can name agents
- [ ] Move app5's path rules out of the gateway and into the PDP; the gateway only enforces
- [ ] Log every decision with the person, the agent, the action and the resource
- [ ] Decide what PEPs do when the PDP can't be reached (deny by default)
