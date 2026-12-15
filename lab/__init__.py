"""Tiny, dependency-free identity lab shared by the sample apps.

Everything here is a teaching stand-in: tokens are HMAC-signed JWTs with a
shared demo key, and the identity provider is an in-memory toy that follows
the request and response shapes of OAuth 2.0 Token Exchange (RFC 8693).
Do not use any of it in production. docs/keycloak.md maps each piece to the
real Keycloak configuration.
"""
