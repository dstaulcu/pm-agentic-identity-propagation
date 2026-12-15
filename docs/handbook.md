# Handbook: reading the identity propagation board

## Five minutes
- **The banner** shows how far along the journey we are. Each stage lists the cards it needs and the maturity they must reach; the first stage not yet met is where we are. **Next best bets** are the biggest gaps holding up the current stage.
- **The five rings** are the columns on the Wall:
  - **Foundations:** sign-in, audience checks, keys, the policy decision point, audit and the app inventory that everything else rests on.
  - **OAuth apps via your IdP:** apps that already sign people in through the identity provider (Keycloak is the reference) but give agents no agent-sized tokens.
  - **Apps with no OAuth:** apps with their own users and a shared bot key.
  - **No clean path:** SMB/DFS file shares and other systems that take one service login.
  - **Other networks:** clients in separate identity realms.
- **A card's dot** is its status: grey unassessed, orange idea or prototype, blue pilot, green production. The red badge counts open issues.
- **Open a card** for its tag, what good looks like, what is running, and the issue that takes it to the next level.

## Maturity scale
| Level | Means |
|---|---|
| 0 | Unassessed or not started |
| 1 | Idea or prototype (here: a sample app in this repo shows it) |
| 2 | Pilot: working for some apps or teams |
| 3 | Production: the default way agents reach that kind of system |

## Running a review
1. Open the board in Present mode (`P`) on the Wall view.
2. Start at the banner: which stage are we in, and what holds it up?
3. Walk the next best bets. For each, agree the next issue and give it `maturity:N`.
4. Close issues that are done; the board moves on the next sync.

## Tagging your work
Put a card's tag (shown as `#technique/…`) on an email, Jira issue or Confluence page about that work. **Copy tags** in a card adds the project tag `technique/identity-propagation` too.

## Making it real
- Replace the starting maturity in `data/components.json` with what is actually running, and list it under `expressions` with an owner.
- Set `target` where production isn't the goal.
- Add cards for systems your inventory turns up, then run `node scripts/create-labels.mjs`.
