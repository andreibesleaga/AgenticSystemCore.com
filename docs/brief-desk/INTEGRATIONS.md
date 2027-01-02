# Connecting with the Brief Desk

**Summary.** The page joins two kinds of web. In the **Open Agentic Web**, websites publish agent networks that can
call each other in the visitor's browser. In the **Agentic Knowledge Web**, websites publish their knowledge as
passages with digests, a typed graph and a discovery document. This document says what the page publishes and reads in
each, and how your site can use it.

**Who this is for:** the author of another website or agent. **Read after:** the [overview](README.md).

```mermaid
flowchart LR
  subgraph OAW["Open Agentic Web: agents"]
    C["Sites that call this network"]
    P["Sites this network calls"]
  end
  BD["Brief Desk"]
  subgraph AKW["Agentic Knowledge Web: passages"]
    N1["This node"]
    N2["Systems Graph"]
    N3["Standards Map"]
  end
  C -->|"/desk/brief_desk"| BD
  BD -->|"allowed_peers, with consent"| P
  BD -->|"chunks.jsonl,<br/>knowledge-linkset"| N1
  BD -->|"after a tick"| N2
  BD -->|"after a tick"| N3
```

## Open Agentic Web

### What the page publishes

| Address | What it is |
|---|---|
| `https://agenticsystemcore.com/desk/brief_desk` | the network's name; this is what another site puts among its tools |
| [`/desk/agent-manifest.json`](https://agenticsystemcore.com/desk/agent-manifest.json) | the index: networks, front agent, allowed partners, actions |
| [`/desk/brief_desk.network.json`](https://agenticsystemcore.com/desk/brief_desk.network.json) | the five agents with their instructions |
| [`/desk/links.json`](https://agenticsystemcore.com/desk/links.json) | the link map |
| [`/desk/bridge/action-bridge.html`](https://agenticsystemcore.com/desk/bridge/action-bridge.html) | the bridge, for a hidden frame |

These JSON files answer cross-origin requests from any site.

### Call this network from your site

No change is needed here. With a site built from the
[agentify-website skill](https://github.com/cognizant-ai-labs/agentic-web):

1. Add `https://agenticsystemcore.com/desk/brief_desk` to the `tools` of the agent that should ask.
2. Add `https://agenticsystemcore.com` to `allowed_peers` in your `agent-manifest.json`, and to `frame-src` if your page
   has a Content-Security-Policy.
3. Tell your agent when to ask, for example: "To find or re-check a passage about AgenticSystemCore, ask the Brief Desk."
4. Check it: `node check_partner.mjs https://agenticsystemcore.com/desk/brief_desk --origin https://your-site.example`.

Your visitor's browser then runs this network on your visitor's model. Its agents get three reads over this node's
passages and no more:

| Tool | Input | Result |
|---|---|---|
| `website_search_passages` | `node` ("core"), `query`, `limit` | up to 8 passages with address and excerpt |
| `website_read_passage` | `node`, `passage` | the full text, its digest and `digestMatches` |
| `website_check_citations` | up to 8 pairs of address and digest | unchanged, changed, moved, gone or not checked |

They cannot reach the brief, which belongs to the visitor of this page.

### Be called by this page

The list of partners is closed. To propose your site, open an
[issue](https://github.com/andreibesleaga/AgenticSystemCore.com/issues) with your network's address and one question it
answers well. It should pass the partner check above, answer within about a minute, give facts with sources, and say so
when it does not know. [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md#add-a-partner-site) has the steps of adding one.

The partners today are listed [on the page](https://agenticsystemcore.com/desk/#desk-partners) and in
[desk/README.md](../../desk/README.md).

### What holds between two sites

- The visitor sees a card with your site's name and the start of the request, and can decline.
- The visitor's key is never given to a partner, and a partner cannot choose the model.
- No private field (`sly_data`) crosses in either direction; the network file says so.
- A partner's reads run in a frame on the partner's origin. A partner's write runs in the partner's own window, where
  the visitor confirms it.
- A call chain cannot come back to a network that is already in it.

### A proposal to another site

Systems Graph and Standards Map share one write with this page: a proposal to correct a card. Their agent finds the
card and opens a window on its own site. There the visitor reads the passage and the change, and types a name and a
reason. The chat here receives a reference and a one-line summary. Nothing is published until the visitor sends the
proposal to the maintainers.

`tools/agentify-node.mjs` writes those two networks and their bridges into each node's built site. Its header comment
documents every option.

## Agentic Knowledge Web

### What the page reads from a node

| File | Used for |
|---|---|
| `/.well-known/knowledge-linkset` | the discovery document; it names the node's files and the digest of each |
| `/chunks.jsonl` | the passages, one JSON object per line |
| `/chunks-01.jsonl` and so on | the passages of a node with more than 500 items; `/chunks.jsonl` is then their list |

The page uses these members of a passage: `id`, `iri` (the article's address), `text`, `digest` (SHA-256 of the
text), `title`, `section`, `abstract`, `license` and `license_url`. The address of a passage is `iri` + `#chunk-` + the
first 16 characters of `id`.

The format is the [AgenticSystemCore specification](https://agenticsystemcore.com/specs/); the discovery document is
described in
[draft-besleaga-agentic-knowledge-wellknown](https://datatracker.ietf.org/doc/draft-besleaga-agentic-knowledge-wellknown/),
an Internet-Draft, which is work in progress.

### Check a citation with your own tools

The check needs no part of this page. This example is for Linux, with `curl`, `jq` and `sha256sum`:

```sh
curl -s https://agenticsystemcore.com/chunks.jsonl \
  | jq -rj 'select(.id | startswith("3bb4f25f4fb8a70b")) | .text' \
  | sha256sum
```

Compare the result with the `digest` of that passage, or with the digest in a brief.

### Publish a node of your own

Any site built with the [engine](https://github.com/andreibesleaga/agentic-system-core) publishes these files.
Start with [Publish a Level-0 node](https://agenticsystemcore.com/procedures/publish-a-level-0-node/). For the page to
read your node, its two files must answer cross-origin requests (`Access-Control-Allow-Origin: *`), and the node must be
added here; see [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md#let-the-page-read-another-node).

## Browser assistants (WebMCP)

In a browser with WebMCP, or with an extension that supports it, the page registers eight tools named `desk_…`, such as
`desk_search_passages` and `desk_add_card`. They run the same actions as the page's own assistant. A tool that changes
the brief opens the page's dialog first, whatever the calling assistant asked before. Without WebMCP nothing is
registered.
