"""app5 (tier 3, no clean path): keeping the user at a legacy backend (SMB / Kerberos-era file shares).

The share only understands its own static credential, so the user cannot travel all the
way. A gateway (the pattern in File Share Gateway) is the last place the user is known:
it validates the delegated token, maps the share path to a policy by longest-prefix match,
decides on the user's groups and the acting agent, then calls the backend with the share's
own credential. The gateway's audit record is what ties the backend's anonymous-looking
access back to "alice, via research-agent".
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lab import resource, tokens, world  # noqa: E402
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app3-delegation"))
from app import Agent as DelegatingAgent  # noqa: E402  (reuse app3's agent)


class LegacyShare:
    """Stands in for an SMB share: one service credential, no idea who the user is."""

    def __init__(self, credential):
        self.credential = credential
        self.files = {r"\\corp\dfs\finance\q4.xlsx": "Q4 workbook",
                      r"\\corp\dfs\eng\design.docx": "Design doc"}
        self.log = []

    def read(self, credential, path):
        if credential != self.credential:
            raise PermissionError("bad share credential")
        self.log.append({"who": "svc-share-gateway", "path": path})
        return self.files[path]


class Gateway:
    audience = "file-share-gateway"
    # Policy registry: DFS prefix -> groups allowed (mirrors the share's entitlement groups).
    policies = {r"\\corp\dfs\finance": {"finance"}, r"\\corp\dfs\eng": {"engineering"}}
    allowed_actors = {"service-account-research-agent"}

    def __init__(self, share, credential):
        self.share, self.credential = share, credential
        self.audit = []

    def policy_for(self, path):
        matches = [p for p in self.policies if path.lower().startswith(p.lower() + "\\")]
        return self.policies[max(matches, key=len)] if matches else None

    def read(self, token, path):
        entry = {"resource": self.audience, "path": path}
        try:
            claims = tokens.verify(token, audience=self.audience)
            chain = tokens.actor_chain(claims)
            entry.update(subject=claims["sub"], actors=chain)
            if chain and chain[0] not in self.allowed_actors:
                raise resource.Denied(f"actor {chain[0]} not allowed")
            groups = self.policy_for(path)
            if groups is None:
                raise resource.Denied("no policy covers this path (default deny)")
            if not groups & set(claims.get("groups", [])):
                raise resource.Denied(f"{claims['sub']} lacks {sorted(groups)}")
        except (tokens.TokenError, resource.Denied) as exc:
            entry.update(decision="deny", reason=str(exc))
            self.audit.append(entry)
            raise resource.Denied(str(exc))
        entry["decision"] = "allow"
        self.audit.append(entry)
        return self.share.read(self.credential, path)


def build():
    idp, files = world.build()
    idp.grant_consent("alice", "service-account-research-agent", {"files:read"})
    idp.grant_consent("bob", "service-account-research-agent", {"files:read"})
    share = LegacyShare("share-secret")
    return idp, files, Gateway(share, "share-secret"), share


def main():
    print("app5  legacy share behind a policy gateway\n")
    idp, files, gw, share = build()
    agent = DelegatingAgent(idp, files)
    path = r"\\corp\dfs\finance\q4.xlsx"
    print("Alice:", gw.read(agent.delegate(world.login(idp, "alice"), gw.audience, "files:read"), path))
    try:
        gw.read(agent.delegate(world.login(idp, "bob"), gw.audience, "files:read"), path)
    except resource.Denied as exc:
        print("Bob:", exc)
    print("\nShare's own log (only the gateway's credential):", share.log)
    print("Gateway audit (who really asked):")
    for e in gw.audit:
        print("  ", e["subject"], e["actors"], e["decision"])


if __name__ == "__main__":
    main()
