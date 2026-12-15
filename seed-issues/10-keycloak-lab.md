---
title: "Sample app: run app2 and app3 against a real Keycloak"
labels: [sample-app, tier-1, component:token-exchange, component:agent-delegation]
---
The lab's toy IdP follows Keycloak's rules but isn't Keycloak. Add a docker-compose with Keycloak, a realm export matching docs/keycloak.md (assistant-ui, research-agent, files-api, front-door, file-share-gateway, groups), and a switch so app2 and app3 call the real token endpoint. app3 needs the delegation preview features turned on.
