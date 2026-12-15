"""A small protected API (a document store) with an audit log."""
from . import tokens


class Denied(Exception):
    pass


class FilesAPI:
    def __init__(self, audience="files-api", key=tokens.DEMO_KEY, *, validate_audience=True,
                 trusted_services=(), allowed_actors=None):
        self.audience = audience
        self.key = key
        self.validate_audience = validate_audience
        self.trusted_services = set(trusted_services)   # the legacy "god mode" accounts
        self.allowed_actors = allowed_actors             # None = any actor
        self.docs = {}
        self.audit = []

    def put(self, path, text, owner, readers=()):
        self.docs[path] = {"text": text, "owner": owner, "readers": set(readers)}

    def read(self, token, path):
        entry = {"resource": self.audience, "path": path}
        try:
            claims = tokens.verify(token, self.key, audience=self.audience if self.validate_audience else None)
            entry.update(subject=claims["sub"], actors=tokens.actor_chain(claims), client=claims.get("azp"))
            if "files:read" not in claims.get("scope", "").split():
                raise Denied("missing scope files:read")
            chain = entry["actors"]
            if chain and self.allowed_actors is not None and chain[0] not in self.allowed_actors:
                raise Denied(f"actor {chain[0]} is not allowed here")
            doc = self.docs.get(path)
            if doc is None:
                raise Denied("no such document")
            if not (claims["sub"] in self.trusted_services or claims["sub"] == doc["owner"]
                    or doc["readers"] & set(claims.get("groups", []))):
                raise Denied(f"{claims['sub']} may not read {path}")
        except (tokens.TokenError, Denied) as exc:
            entry.update(decision="deny", reason=str(exc))
            self.audit.append(entry)
            raise Denied(str(exc))
        entry["decision"] = "allow"
        self.audit.append(entry)
        return doc["text"]
