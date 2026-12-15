---
title: "Gap: SMB/DFS file shares and other systems with no clean path"
labels: [identity-gap, tier-3, component:file-share-gateway, component:path-policy-registry, maturity:2]
---
SMB shares and Kerberos-only services can't take OAuth tokens, so the user can't travel the last hop. Pattern: a policy gateway that decides for the user (by DFS path, longest-prefix match to a policy) and then uses the share's own credential, keeping the user in its own audit. Shown by app5; built out in File Share Gateway: https://github.com/dstaulcu/file-share-gateway

Open questions carried from that project: one storage credential versus one per permission group; how to reconcile the policy registry with the real share ACLs to catch drift.
