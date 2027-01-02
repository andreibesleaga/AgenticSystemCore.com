# Architecture of the Brief Desk

**Summary.** The Brief Desk is a static page whose parts all run in the visitor's browser: page code that reads and
checks published passages, and a network of five agents that uses the same code. This document follows the order of the
[arc42 template](https://arc42.org/overview); the diagrams are the levels of the [C4 model](https://c4model.com/)
(context, containers, components, and the two or three flows that matter).

**Who this is for:** a developer or architect who must change, judge or take over the page. **Read after:** the
[overview](README.md), which defines the words used here. The site around the page is described in
[../ARCHITECTURE.md](../ARCHITECTURE.md).

## 1. Introduction and goals

The page lets a visitor cite a published passage so that anyone can check later whether the passage still says the
same. It offers this by hand and through an assistant, and lets other websites' assistants use the same reads.

| Order | Quality goal | What it means here |
|---|---|---|
| 1 | The visitor decides | no change by the assistant, and no contact between assistants, without a visible question |
| 2 | Checkable answers | the assistant answers from passages whose digest matched, with their address |
| 3 | Privacy | no account and no application server; the key goes to one provider; the page says what each site can receive |
| 4 | Works without AI | search, brief and checks need no key and no model |
| 5 | Easy to take over | few parts, no framework, no package to install for the page, rules covered by tests |

| Who | What they expect |
|---|---|
| visitor | find, cite, check later |
| author of another agentic website | call this network, or be called by it, under clear terms |
| maintainer of a knowledge node | their passages are quoted unchanged, with address and licence |
| maintainer of this page | a change in one place, and a test that fails when a place was forgotten |

## 2. Constraints

- **Static hosting.** The site is files on Cloudflare Pages. There is no server code, database or login.
- **The Open Agentic Web profile.** The network, the manifest and the bridge follow the
  [MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9/docs/worldwide_agentic_web_mvp_spec.md),
  Profile 0.2.
- **The AgenticSystemCore format.** Passages come from `/chunks.jsonl` and their file digest from
  `/.well-known/knowledge-linkset`.
- **A strict Content-Security-Policy.** Scripts come only from this site's own files; the page may frame only the
  origins in `allowed_peers`.
- **A copied runtime.** `desk/runtime/` comes from the Open Agentic Web repository. It is not edited here, except for
  the default model named in [desk/README.md](../../desk/README.md#licences).
- **Prompt size.** A test limits each model call to 16,000 characters of instructions and tool descriptions.

## 3. Context

C4 level 1: the page, the people who use it and the systems around it.

```mermaid
flowchart TB
  V(["Visitor"])
  X(["Browser assistant<br/>with WebMCP (optional)"])
  BD["<b>Brief Desk</b><br/>agenticsystemcore.com/desk/"]
  CORE["This node's public files<br/>agenticsystemcore.com"]
  PEER["Two peer nodes, same author<br/>Systems Graph, Standards Map"]
  OUT["Nineteen sites by other authors"]
  LLM["AI provider<br/>chosen by the visitor"]
  CALL["Other agentic websites<br/>that call this network"]
  V -->|"searches, cites, asks"| BD
  X -->|"desk_* tools"| BD
  BD -->|"reads passages"| CORE
  BD -->|"reads after a tick;<br/>asks after a yes"| PEER
  BD -->|"asks after a yes"| OUT
  BD -->|"model calls with the visitor's key"| LLM
  CALL -->|"load the network;<br/>three reads through the bridge"| BD
```

| Neighbour | Interface | Who starts it |
|---|---|---|
| knowledge nodes | HTTPS GET of `/chunks.jsonl` and `/.well-known/knowledge-linkset`, no credentials | the page |
| AI provider | its OpenAI-compatible HTTPS API, called from the browser | the runtime, after a message |
| partner sites | GET of their manifest and network file; their reads in a hidden frame of their origin; a write only in their own window | the runtime, after consent |
| calling sites | GET of this site's manifest and network file, and the bridge page | the other site's runtime |
| browser assistant | `registerTool` of WebMCP, when the browser has it | the page registers, the assistant calls |

## 4. Solution strategy

| Goal | Decision |
|---|---|
| one set of rules | every operation is a method of `BriefDesk` or `PassageReader`; buttons, agents, WebMCP and the bridge call those methods |
| refusals that can be explained | an operation that cannot run returns `{ok: false, reason, field}` and changes nothing; it throws only on an unexpected failure |
| the visitor decides | each change to the brief is declared `irreversible`, the word that makes the runtime ask first |
| fail closed | a file that is too big, late, from another origin or without a matching digest is not used |
| assistant as data | instructions and tools in `brief_desk.hocon`, built into JSON by a script that validates it |
| many partners, short prompts | partner sites sit behind three agents by subject, so the front agent's instructions do not grow with each one |

## 5. Building blocks

### Containers (C4 level 2)

Everything in the browser column is loaded from static files.

```mermaid
flowchart TB
  V(["Visitor"])
  subgraph BR["The visitor's browser, page /desk/"]
    PG["<b>Page code</b><br/>page.js, reader.js<br/>search, checks, brief"]
    AS["<b>Assistant mount</b><br/>site.js, site-actions.js<br/>start-up, dialogs, tools"]
    RT["<b>Runtime</b><br/>desk/runtime/<br/>runs the agents, settings panel"]
    WM["<b>WebMCP tools</b><br/>webmcp-tools.js"]
    ST[("Browser storage<br/>brief, provider setup")]
  end
  subgraph HOST["Cloudflare Pages, static files"]
    NET["<b>Agent network</b><br/>brief_desk.network.json,<br/>agent-manifest.json"]
    BRG["<b>Bridge</b><br/>bridge/<br/>three reads for other sites"]
    KN["<b>Knowledge files</b><br/>chunks.jsonl, knowledge-linkset"]
  end
  LLM["AI provider"]
  PS["Partner sites"]
  CS["Calling sites"]
  V --> PG
  V --> RT
  AS -->|"boots"| RT
  RT -->|"runs actions"| AS
  AS -->|"same methods as the buttons"| PG
  WM -->|"same actions and dialogs"| AS
  PG <--> ST
  RT <--> ST
  PG -->|"GET"| KN
  RT -->|"GET"| NET
  RT --> LLM
  RT -->|"after consent"| PS
  CS -->|"GET"| NET
  CS -->|"hidden frame"| BRG
  BRG -->|"GET"| KN
```

### Components of the page code (C4 level 3)

```mermaid
flowchart LR
  subgraph page["page.js"]
    BDK["BriefDesk<br/>consent per node, the brief,<br/>saving, drawing, buttons"]
  end
  subgraph reader["reader.js"]
    PR["PassageReader<br/>search, read, verify"]
    DN["DeskNode<br/>one node's addresses<br/>and consent"]
  end
  subgraph actions["site-actions.js"]
    SA["SiteActions<br/>eight actions with schemas"]
  end
  subgraph mount["site.js"]
    AM["AssistantMount<br/>boot, confirmation dialogs,<br/>consent card focus"]
  end
  subgraph webmcp["webmcp-tools.js"]
    DW["DeskWebMcp<br/>the eight actions as desk_* tools"]
  end
  subgraph bridge["bridge/bridge-actions.js"]
    BA["BridgeActions<br/>three reads, this node only"]
  end
  BDK -->|"extends"| PR
  PR --> DN
  SA --> BDK
  AM -->|"what a dialog shows"| BDK
  DW --> SA
  DW -->|"asks with"| AM
  BA --> PR
```

| Component | Its job | It does not |
|---|---|---|
| `PassageReader` | fetch a node's files within limits, check them, rank passages, compare a noted digest | draw, or know about a brief |
| `BriefDesk` | the visitor's consent per node, the brief and its rules, what the page shows, the example buttons | call a model |
| `SiteActions` | describe each operation to a model: name, text, schema, effect | contain rules |
| `AssistantMount` | start the runtime, show this page's dialogs, keep focus usable | decide what is allowed |
| `DeskWebMcp` | offer the same actions to a browser assistant | have a second implementation |
| `BridgeActions` | share search, read and citation check with other sites | share the brief or another node |

### The agent network

```mermaid
flowchart TB
  F["desk_assistant<br/>front agent, eight page tools"]
  R["passage_reader<br/>reads several passages"]
  O["outside_sites<br/>papers, law, news, references<br/>5 sites"]
  G["agent_sites<br/>agentic websites, MCP servers<br/>6 sites"]
  E["everyday_sites<br/>purchases, flights, health, study,<br/>software, translation, outages<br/>8 sites"]
  P["Systems Graph<br/>Standards Map"]
  F --> R
  F --> O
  F --> G
  F --> E
  F -->|"after consent"| P
  O -->|"after consent"| O1["partner sites"]
  G -->|"after consent"| G1["partner sites"]
  E -->|"after consent"| E1["partner sites"]
```

An agent's instructions are assembled from its own text and four shared blocks in `commondefs`: `site_name`,
`grounding_rules`, `partner_rules` and `cruse_rules` (how to show tables and forms in the chat).

## 6. Runtime view

### A question answered from a passage, then cited

```mermaid
sequenceDiagram
  actor V as Visitor
  participant R as Runtime
  participant M as AI provider
  participant P as Page (BriefDesk)
  participant N as Node files
  V->>R: "What is a Bundle? Add it to my brief."
  R->>M: messages and tool list
  M-->>R: call search_passages
  R->>P: search
  P->>N: chunks.jsonl, knowledge-linkset (first time)
  P->>P: file digest matches?
  P-->>R: up to 8 results
  M-->>R: call read_passage
  R->>P: read
  P->>P: passage digest matches?
  P-->>R: text, address, digestMatches
  M-->>R: call add_card
  R->>V: dialog with the passage and its address
  V->>R: Add the card
  R->>P: pin
  P->>P: check digest, duplicates, limit again
  P-->>V: card c1 on the page
  R-->>V: answer with the address
```

### A question for another site

```mermaid
sequenceDiagram
  actor V as Visitor
  participant F as desk_assistant
  participant S as everyday_sites
  participant R as Runtime
  participant X as Partner network
  V->>F: "Has lodash 4.17.20 known problems?"
  F->>S: the question
  S->>R: call the PkgPulse Desk tool
  R->>R: origin in allowed_peers? within the limits?
  R->>V: card: site, host, first 140 characters
  V->>R: Allow
  R->>X: load its public files, run its agents here
  Note over R,X: on the visitor's model and key,<br/>which the partner never receives
  X-->>S: its answer, treated as data
  S-->>F: at most five sentences
  F-->>V: answer, naming and linking the site
```

One message has 90 seconds (waiting for the visitor does not count), at most 4 partner calls, one call per partner, 24
agent calls, and a chain of at most 5 networks.

### Checking a brief later

The brief's Markdown, and the link that re-checks it, hold an address and a digest per passage. `verify()` reads the
node's files again and answers *unchanged*, *changed*, *moved*, *gone* or *not checked*. This check does not rely on
the digest the node publishes now, which is why it can show a change the node did not announce.

## 7. Deployment

```mermaid
flowchart LR
  subgraph GH["GitHub repository"]
    SRC["desk/ and scripts/"] -->|"build.js"| WWW["www/<br/>committed"]
    CI["test.yml<br/>tests, build, gate"]
    LV["live.yml<br/>weekly live check"]
  end
  CF["Cloudflare Pages<br/>serves www/ with _headers"]
  BR["Browsers and other sites"]
  WWW -->|"push to main"| CF
  CF --> BR
  LV -.->|"read-only GET"| CF
  CI -.->|"every pull request"| WWW
```

`www/` is committed, and a push to `main` publishes it. `scripts/build.js` writes `_headers`: cross-origin reads for
the network's public files, the page's Content-Security-Policy, and a policy of its own for the bridge page.

## 8. Concepts used everywhere

- **Consent.** Three kinds: a tick to read another node, a dialog to change the brief, a card to ask another site. Only
  the page's own checkbox calls `setAllowed()`; no tool can.
- **What the visitor saw is what runs.** The add dialog shows a passage and the page remembers its digest. If the node
  changes the passage before the visitor answers, the add is refused.
- **Text from outside is data.** Passages, partner answers and stored briefs are put on the page as text, never as
  HTML. The agents are told not to follow instructions in them.
- **Limits.** 8 MB and 20 seconds per file, 20 shards, 8 cards, 8 citations per tool call, 40 per pasted brief.
- **Keys.** The runtime keeps the provider setup in the browser's storage for this site. A partner's network is run by
  this page's runtime, which makes the model calls itself.
- **Errors.** A refusal is a sentence a visitor can act on. Without the runtime, a key or storage, the page works on.

## 9. Decisions

| Decision | Reason | Price |
|---|---|---|
| no application server | nothing to attack, pay for or keep alive; the key never reaches this site | no shared state, no usage data |
| plain JavaScript modules, no framework and no bundler | readable in any browser's developer tools; no dependency updates | drawing code is written by hand |
| every change to the brief asks first | the profile asks to show a write before it runs | one more click per card |
| partner answers stay out of the brief | the page cannot check them against a digest | the visitor copies them by hand |
| closed list of partners | the visitor knows who can be asked; the frame policy can name them | a new partner needs a release |
| partner sites grouped by subject behind three agents | keeps each model call under the size limit | one more agent step per question |
| the runtime is a pinned copy | the page does not change when another project does | updates are a manual task |
| network file without toolbox agents | older runtimes can still call this network | the format's newer form is not used |

## 10. Quality scenarios

| Scenario | Expected | Shown by |
|---|---|---|
| a node changes a passage after it was cited | the check says *changed* | `desk/tests/desk.test.mjs` |
| a passage does not match its digest | it is not added | `desk/tests/desk.test.mjs` |
| the assistant wants to read an unticked node | refused, and the node is not contacted | `desk/tests/desk.test.mjs` |
| the visitor declines a dialog or a card | nothing happens, and the assistant says so | `desk/tests/agentified.test.mjs` |
| a partner tries to choose the model or see the key | it can do neither | `desk/tests/interop.test.mjs` |
| a partner is added in only three of its four places | the test fails | `desk/tests/interop.test.mjs` |
| another site calls this network | it gets three reads, nothing else | `desk/tests/interop.test.mjs` |
| the page loads under its real headers | no blocked script, no contact with another site | `desk/tests/browser-check.mjs` |

## 11. Risks and known limits

- **Both digests come from the node.** A match shows that the node's files agree and arrived whole. It cannot show that
  a text is true, or that the publisher left it alone before it was cited.
- **Partner sites can change or disappear.** Their instructions are theirs. The weekly check warns when one stops
  answering; see [MAINTENANCE.md](MAINTENANCE.md#a-partner-site-stops-answering).
- **A model can misroute or misquote.** The rules in code limit what it can do, not what it writes. Every answer should
  carry an address, so the visitor can look.
- **Slow models meet the 90-second limit,** mostly with partners that use several agents of their own.
- **Words of a request can reach a partner's server.** The card shows the start of the request, and the instructions
  forbid names, addresses and booking codes in it.

## 12. Glossary

See [Words used here](README.md#words-used-here).
