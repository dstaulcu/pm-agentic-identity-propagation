"""Minimal compact JWT (HS256) signing and verification for the demos."""
import base64
import hashlib
import hmac
import json
import time

DEMO_KEY = b"demo-only-shared-key-not-a-secret"


class TokenError(Exception):
    """A token failed verification (signature, expiry or audience)."""


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def sign(claims: dict, key: bytes = DEMO_KEY) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    head = _b64(json.dumps(header, separators=(",", ":")).encode())
    body = _b64(json.dumps(claims, separators=(",", ":"), sort_keys=True).encode())
    sig = hmac.new(key, f"{head}.{body}".encode(), hashlib.sha256).digest()
    return f"{head}.{body}.{_b64(sig)}"


def decode_unverified(token: str) -> dict:
    """Read claims without checking anything. For display and audit only."""
    return json.loads(_unb64(token.split(".")[1]))


def audiences(claims: dict) -> list:
    aud = claims.get("aud", [])
    return [aud] if isinstance(aud, str) else list(aud)


def verify(token: str, key: bytes = DEMO_KEY, *, audience: str = None, now: float = None) -> dict:
    """Check signature and expiry, and the audience when one is given."""
    try:
        head, body, sig = token.split(".")
    except (AttributeError, ValueError):
        raise TokenError("malformed token")
    expected = hmac.new(key, f"{head}.{body}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(expected, _unb64(sig)):
        raise TokenError("bad signature")
    claims = json.loads(_unb64(body))
    if claims.get("exp", 0) < (now if now is not None else time.time()):
        raise TokenError("expired")
    if audience is not None and audience not in audiences(claims):
        raise TokenError(f"audience mismatch: token is for {audiences(claims)}, not {audience!r}")
    return claims


def actor_chain(claims: dict) -> list:
    """Return the delegation chain from the RFC 8693 `act` claim, current actor first."""
    chain, act = [], claims.get("act")
    while act:
        chain.append(act.get("sub"))
        act = act.get("act")
    return chain
