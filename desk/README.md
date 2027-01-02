# desk/: the Brief Desk, an open agentic website page

The page `/desk/` of agenticsystemcore.com. A visitor searches the passages a knowledge node
publishes, checks each against the SHA-256 digest the node published for it, and keeps a
brief of cited cards. An assistant of five agents does the same in the visitor's browser,
on the AI provider and key the visitor chooses.

[docs/brief-desk/](../docs/brief-desk/README.md) has the user guide, the architecture with diagrams, a developer guide and the
maintenance steps. This file is the reference: what each file is, the commands, and where the copied code comes from.

It follows the [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9/docs/worldwide_agentic_web_mvp_spec.md)
(Profile 0.2) and was built with that repository's `agentify-website` skill.

## Files

| Path | What it is |
|---|---|
| `section.html` | the page body; `scripts/build.js` draws it in the site's frame at `/desk/` |
| `reader.js` | reads and checks a node's published passages: search, read with the digest check, the check of the passage file against the node's discovery document, and the later check of a noted digest; used by the page, by this site's bridge and by the bridges of the two peer nodes |
| `page.js` | the page: the visitor's consent per node, the brief, checking a brief again, what is drawn; the page's buttons and the assistant call the same methods |
| `site-actions.js` | the eight actions the page's own agents get (`website_*` tools) |
| `bridge/bridge-actions.js` | the three reads shared with every calling site: search, read, and the check of saved citations, this node only |
| `site.js` | boots the runtime, the confirmation dialog, the consent card's focus |
| `webmcp-tools.js` | offers the same eight actions to a browser assistant that supports WebMCP (such as the WebAIAssist extension), as tools named `desk_*`; the three that change the brief open the page's own dialog first; with no WebMCP in the browser it registers nothing |
| `brief_desk.hocon` | the agent network, source of truth |
| `brief_desk.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html`, `bridge/agent-manifest.json` | written by `tools/build_network.mjs`; do not edit |
| `agent-manifest.json`, `links.json` | the site's index of networks, and the peer link map |
| `desk.css` | the assistant's layout with this site's colours |
| `runtime/` | the browser runtime, copied from the skill (see below; one change) |
| `tools/`, `templates/` | the skill's build, partner-check and serve scripts, and the templates the build reads |
| `tests/` | the skill's test template filled in for this page, `desk.test.mjs` (the page's own rules), `webmcp.test.mjs` (the WebMCP tools), `interop.test.mjs` (the seven interoperability checks of the specification's section 6, on this site's built files and the two peers' published networks in `fixtures/peers/`), `fixtures.mjs`, the skill's DOM stand-ins, the organisers' in-process web and scripted router in `linking/`, and `browser-check.mjs` |

The network's address is `https://agenticsystemcore.com/desk/brief_desk`. The address is a name:
a runtime reads `agent-manifest.json` beside it. Opened in a browser, it leads to `/desk/` (two
lines in `_redirects`, written by `scripts/build.js`). The network can call the
networks of the two peer nodes, each after the visitor agrees:
`https://patterns.agenticsystemcore.com/agents/pattern_cards` and
`https://standards.agenticsystemcore.com/agents/standards_map`. Those are written by
`../tools/agentify-node.mjs` in each node's repository, with a bridge that shares three reads over
that node's own passages (search, read with the digest check, and a check of saved citations), so a
peer's guide answers from passages it read and checked. Opened in a browser, each peer address leads
to that node's home page, and `/favicon.ico` to its `/favicon.svg` (lines the tool adds to the
node's `_redirects`; `agsc build` removes them, so the tool runs again after every build). With `--callers`, it also shares one write
with the sites named: a proposal to change a card, confirmed in a window on the node's own site.

Three more agents ask sites by other authors, each after the visitor agrees. They are grouped by subject, so that neither the
front assistant's prompt nor any of theirs grows with every site:

- `outside_sites`: CiteGuard Desk (retracted papers), Replication Desk (numbers in a paper), Agent News (what outlets report),
  Wayfarer Oasis (references on agent protocols), Lex.NY (New York law);
- `agent_sites`: Agent Customs (inspect an agent network), Pinned (has it changed), Rayo (find an agentic website), Agent Atlas
  (whom a site contacts and who can call it), Retrofit (how ready a website is for agents), Knot Verified (MCP servers);
- `everyday_sites`: ReturnRights Desk (purchases), Readout (drug trials), FlightRights Desk (flights), DegreePath Commons
  (degrees), Deadline Desk (contests), PkgPulse Desk (npm and PyPI packages), Lingo Bridge (short translations), Upstream (outages).

Their answers are their own: the page does not check them, and they do not enter the brief. To add or remove a site, change four
places, which a test compares: `tools`, `link_labels` and the instructions in `brief_desk.hocon`, `allowed_peers` in
`agent-manifest.json`, and the list in `section.html`. Then build the network and the site. The weekly live check
(`../scripts/live-check.mjs`) warns when one of them stops answering; take a site out when it stays silent.

## What the checks show

A node publishes each passage with the SHA-256 digest of its text (`/chunks.jsonl`) and the
digest of that whole file in its discovery document (`/.well-known/knowledge-linkset`).
`reader.js` compares the file with the one and each passage with the other. Both digests
come from the same site as the text: a match shows that the node's files agree and arrived
whole, not that the text is true, and not that the publisher left it alone. The check that
does not depend on the node is the later one: a brief keeps each card's digest, and
**Check the brief again**, or **Check a saved brief** on a brief copied as Markdown, reads
each passage again and reports it unchanged, changed, moved or gone.

## Commands

From the repository root:

```sh
node desk/tools/build_network.mjs desk/brief_desk.hocon --manifest desk/agent-manifest.json   # after editing the .hocon or the manifest
node --test "desk/tests/*.test.mjs" tools/agentify-node.test.mjs                               # no browser, no network, no model
node scripts/build.js && node scripts/check.js                                                 # the site, with /desk/
node scripts/serve-www.mjs --port 8090                                                         # the built site with its real headers
CHROME_EXE=<chromium> PW_MODULES=<folder with node_modules/playwright-core> node desk/tests/browser-check.mjs --base http://127.0.0.1:8090
node desk/tools/check_partner.mjs https://agenticsystemcore.com/desk/brief_desk                 # as another site sees this network
```

`browser-check.mjs` needs no key and makes no model call: it checks that the page and the
runtime load under the page's Content-Security-Policy, the page's own search and brief,
the confirmation dialog, the consent card, and that no other site is contacted before the
visitor acts.

## What the visitor's provider receives

The assistant sends the visitor's messages, and the passages it reads, to the AI provider
the visitor picks. The key stays in this browser's storage for this site and goes only to
that provider, never to a peer site. To stop using it, select **Delete setup** under
**Advanced settings** and close the tab.

## Licences

`runtime/`, `tools/`, `templates/`, the DOM stand-ins in `tests/` (`stub_*.mjs`,
`scripted_model.mjs`) and `tests/linking/` come from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) at commit
`29a4226`, except `runtime/`, which is from commit `e6dff3d` (31 Dec 2026; "Connect with Otari" uses Otari's present sign-in
addresses, for US and EU accounts), and `tools/build_network.mjs`, which is from commit `d67755e` (24 Nov 2026), Apache-2.0 (`runtime/LICENSE.txt`, `tools/LICENSE.txt`); they are not changed, except the OpenRouter default model in `runtime/openrouter-connect.js` and its hint in `runtime/ui.js` (18 Dec 2026: the skill's free model answered 429 to the organisers' real-model check; each changed file says so at the top or beside the change), and one import path in
`tests/linking/example_web.mjs`, which points at `../../runtime/`.
`site.js` and `tests/agentified.test.mjs` are that repository's templates (`templates/site.js`
and its test template, Apache-2.0), filled in for this page. `bridge/action-bridge.html`
is its bridge page, written by `tools/build_network.mjs`. `templates/bridge/` comes from
commit `0516537` of the same repository, and `../tools/node-bridge/propose-window.js` is adapted from its
`templates/bridge/write-window.js` (Apache-2.0).
`../tools/node-bridge/runtime/` holds the seven runtime files that `../tools/agentify-node.mjs` copies into a node, unchanged, from
commit `d67755e`.

The network file stays in the format without toolbox agents, and `tools/build_network.mjs` stays at the commit that writes
it. The present runtime runs both formats. A site with an older runtime cannot run a network in the newer one, so with it
that site could no longer call this network.
The rest of this folder is this repository's own code, Apache-2.0.
