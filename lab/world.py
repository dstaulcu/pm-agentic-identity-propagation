"""The shared cast: two users, an assistant UI, an agent, and a document store."""
from .idp import ToyIdP
from .resource import FilesAPI


def build(**files_api_options):
    idp = ToyIdP()
    idp.add_user("alice", groups=["finance"])
    idp.add_user("bob", groups=["engineering"])
    # The chat UI people sign in to. Its login tokens are for the agent backend.
    idp.add_client("assistant-ui")
    # The agent backend: a confidential client allowed to exchange toward tools.
    idp.add_client("research-agent", "agent-secret", audiences={"files-api", "file-share-gateway",
                                                         "front-door"},
                   scopes={"files:read", "chat"}, exchange=True,
                   exchange_lifetime=120)
    files = FilesAPI(**files_api_options)
    files.put("/finance/q4-forecast.md", "Q4 forecast: up 4%", owner="alice", readers={"finance"})
    files.put("/eng/roadmap.md", "Roadmap: ship v2", owner="bob", readers={"engineering"})
    return idp, files


def login(idp, user):
    """What the agent backend receives after the user signs in to the assistant UI."""
    return idp.login(user, "assistant-ui", scope="chat files:read", audience=["research-agent"])
