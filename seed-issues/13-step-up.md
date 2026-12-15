---
title: "Feature: ask the person before high-risk agent actions"
labels: [enhancement]
---
Read scopes can be delegated ahead of time; writes, deletes and sends often shouldn't be. Explore a step-up pattern: the agent's session lacks the write scope, the tool answers with "needs the user", and the user approves that one action, producing a single-use token. app4 already blocks the write; this adds the approval path.
