# Changelog

What changed in each release, newest first. The version number lives in `VERSION`; releases are tagged `vX.Y.Z`.

## [Unreleased]

## [1.0.0] - 2026-12-15

First release: a place to track carrying the person, and the agent acting for them, all the way to the system that does the work.

### Added
- **Interactive tracker board**, live on GitHub Pages and buildable as one offline HTML file. It has 22 cards in five rings (Foundations, OAuth apps via your IdP, Apps with no OAuth, No clean path, Other networks), a five-stage journey from "Shared accounts" to "Everywhere", Wall, Map and Glossary views, and card maturity taken from closed issues.
- **Five sample apps** (app1 to app5), plain Python with tests and nothing to install: the shared-credential baseline, down-scoped token exchange, delegation that names the agent, a front door for apps with no OAuth, and a policy gateway for file shares.
- **Policy decision point** card and notes: tokens say who is asking, one PDP decides whether the call is allowed, and apps and gateways enforce it (NIST SP 800-162, OpenID AuthZEN Authorization API 1.0).
- **Vendor-neutral wording**: the patterns rest on OAuth standards, with Keycloak as the reference identity provider and notes on what it supports today.
- **Clients in other networks**: cross-realm options (identity chaining, brokering, trusted partner keys) written up for partners with their own identity realms.
- **Docs**: a README for users, administrators and developers with sequence diagrams, a handbook for reading the board, standards notes, and infographic diagrams with Gemini prompts.
- **Tracking**: 17 starter issues linked to cards, issue forms for identity gaps and sample app requests, and workflows that test the samples, rebuild the board and publish it.

### Known gaps
- Card maturity reflects the sample apps, not deployments; replace it with what is actually running.
- The cross-realm flow has no sample app yet (issue 16).
