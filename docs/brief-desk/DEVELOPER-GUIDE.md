# Changing the Brief Desk

**Summary.** How to set up, change, test and publish the page with a text editor, Node and git. Each recipe names the
files to edit and the command that proves the change.

**Who this is for:** a developer who knows JavaScript and has not seen this code. **Read after:** the
[overview](README.md); [ARCHITECTURE.md](ARCHITECTURE.md) when a change crosses parts.

## Set up

You need git, and Node 22.13 or later. The tests and the network build need nothing else. To build the whole site you
also need the engine beside this repository:

```sh
git clone https://github.com/andreibesleaga/AgenticSystemCore.com.git
git clone https://github.com/andreibesleaga/agentic-system-core.git
(cd agentic-system-core && npm ci)
cd AgenticSystemCore.com
```

If the engine is elsewhere, set `SITE_ENGINE=<its folder>` for every build and check command.

## Try it on your computer

```sh
node --test "desk/tests/*.test.mjs"          # seconds; no browser, network or model
node scripts/build.js                         # writes www/
node scripts/serve-www.mjs --port 8090        # then open http://127.0.0.1:8090/desk/
```

`serve-www.mjs` sends the same headers as the real host, so the Content-Security-Policy is the real one. After an edit in
`desk/`, build again and reload.

## What to edit

| To change | Edit | Then run |
|---|---|---|
| words or layout on the page | `desk/section.html`, `desk/desk.css` | site build |
| the "How this page works" text | `scripts/build.js`, at `addPage('/desk/'` | site build |
| what the assistant is told, its sample questions or default model | `desk/brief_desk.hocon` | network build, site build |
| how passages are fetched, checked or ranked | `desk/reader.js` | tests, site build |
| the rules of the brief, or what is drawn | `desk/page.js` | tests, site build |
| the operations a model can call | `desk/site-actions.js` | tests, both builds |
| what other sites can call | `desk/bridge/bridge-actions.js` | tests, both builds |
| which partners can be asked | four places, see below | both builds, tests |

Do not edit `desk/brief_desk.network.json`, `desk/agent-mcp.json`, `desk/.well-known/`, `desk/bridge/action-bridge.html`,
`desk/bridge/agent-manifest.json` or anything in `www/`: a build writes them. Do not edit `desk/runtime/`: it is a copy.

The two builds:

```sh
node desk/tools/build_network.mjs desk/brief_desk.hocon --manifest desk/agent-manifest.json   # network build
node scripts/build.js && node scripts/check.js                                                 # site build and its gate
```

## Recipes

### Change what the assistant says or does

1. Open `desk/brief_desk.hocon`. Each agent has `function.description` (what the calling agent reads), `instructions`
   (what this agent is told) and `tools`.
2. Edit the text. `{grounding_rules}` and the other names in braces are replaced with the blocks in `commondefs`. Leave
   `partner_rules` as it is: a test compares it with the template.
3. Run the network build, then the tests. One test measures the size of a model call and prints the number when it is
   over 16,000 characters. Shorten a text instead of raising the limit: long instructions make answers slower and worse.
4. Ask a real question on the local page with your own key. Tests use a scripted model, so they cannot tell whether a
   new wording works.

A sample question is in two places, `sample_queries` in the `.hocon` and `SAMPLES` in `desk/page.js`, in the same order; a
test compares them. `SAMPLE_LABELS` beside it holds the small label of each.

### Add a partner site

1. Check the site. This reads its public files and prints what its agents can reach and the exact lines to add:

   ```sh
   node desk/tools/check_partner.mjs https://partner.example/their_network --origin https://agenticsystemcore.com
   ```

   Read its instructions too, in its `.network.json`. They will run on your visitors' keys.
2. In `desk/brief_desk.hocon`, choose the agent whose subject it is: `outside_sites`, `agent_sites` or `everyday_sites`.
   Add the address to its `tools`, and one line to its instructions in the form of the lines around it. The line starts
   with the tool name that the check printed. Name the site in the agent's `description`, or the front agent will not
   know that it can be asked.
3. In the same file, add the address and the site's name to `link_labels`. The consent card shows this name.
4. In `desk/agent-manifest.json`, add the origin to `allowed_peers`.
5. In `desk/section.html`, add the site to the list `desk-partners`, with an **Example** button: its `data-ask` is a
   question that names the site. Change the number in the list's title.
6. Run both builds and the tests. The test "each partner site by another author is named in the same four places" says
   what is missing.
7. Ask it two or three questions on the local page whose answers you can check elsewhere. Leave it out if it guesses,
   or often needs more than a minute.
8. Update the lists in `desk/README.md` and the numbers in [ARCHITECTURE.md](ARCHITECTURE.md).

### Remove a partner site

Undo steps 2 to 5 and 8, then run both builds and the tests. If it was named in a sample question, change that question in both
places.

### Add an operation for the assistant

1. Write the operation as a method of `BriefDesk` in `desk/page.js`. Return `{ok: true, …}`, or
   `{ok: false, reason, field}` when it cannot run, and change nothing in that case.
2. Describe it in `desk/site-actions.js` with a name, a description for the model, a strict `inputSchema` and an
   `effect`: `read` when it changes nothing, `irreversible` when the visitor must be asked.
3. Register it in `registerActions()` and add its name to `actions.agentTools` in `desk/agent-manifest.json`.
4. For an `irreversible` action, add its dialog to `DIALOGS` and its details to `reviewDetails()` in `desk/site.js`.
5. Add tests: one that it works, one that it refuses, and for a change one that a decline changes nothing. The WebMCP
   tests list the tool names, so add the new one there.
6. Change "eight actions" in `scripts/build.js`, `desk/README.md` and these documents.

### Let the page read another node

1. Check that the node publishes `/chunks.jsonl` and `/.well-known/knowledge-linkset` with
   `Access-Control-Allow-Origin: *`, and that the discovery document has a digest for the passage file.
2. Add `{ id, label, origin }` to `defaultNodes()` in `desk/page.js`.
3. In `desk/section.html`, add a checkbox with the id `desk-allow-<id>` and an option in `desk-node`.
4. Run the tests and the site build. Tick the node on the local page and search it.

### Change the default model

Set `llm_config.model_name` in `desk/brief_desk.hocon` and run both builds. Change the model named in
`desk/section.html`, in the user guide, and in the two runtime files that [desk/README.md](../../desk/README.md#licences)
names. Try the sample questions on the local page with the new model.

### Update the runtime

[MAINTENANCE.md](MAINTENANCE.md#update-the-runtime) has the steps.

## Tests

| Level | File | What it proves | Needs |
|---|---|---|---|
| page rules | `desk/tests/desk.test.mjs` | search, digest checks, the brief, saved briefs, links | Node |
| assistant on the page | `desk/tests/agentified.test.mjs` | instructions, tools, dialogs, prompt size | Node |
| between sites | `desk/tests/interop.test.mjs` | partners, bridge, limits, what never crosses | Node |
| WebMCP | `desk/tests/webmcp.test.mjs` | the `desk_` tools and their dialogs | Node |
| real browser | `desk/tests/browser-check.mjs` | the page under its real headers, no model call | Chromium, `playwright-core` |
| whole site | `scripts/check.js` | the build is reproducible; links, headers, wording | the engine |

The tests use small fixture files with real digests and a scripted model. They never reach the network, so a red test
always means the code or a text changed. Write the test first when you fix a fault: it should fail before the fix.

To update the copies of the two peers' networks in `desk/tests/fixtures/peers/`, take the files the two nodes publish.

## Finding a fault

| Symptom | Where to look |
|---|---|
| the page loads but the assistant does not | the browser console; `AssistantMount.start()` in `desk/site.js` logs "Assistant startup failed" |
| "Refused to …" in the console | the Content-Security-Policy, written in `scripts/build.js`; a new origin belongs in `allowed_peers` |
| the assistant ignores an operation | its name in `actions.agentTools`, its description, the agent's instructions |
| the wrong agent is asked | the `description` of the agent that should have been asked |
| a partner is never offered | `allowed_peers` holds origins without a path; the address in `tools` is exact |
| a partner fails | run `check_partner.mjs` again; then ask the same question on the partner's own page |
| "differs" or "does not match the digest" | a node was read while it was being published, or its build is broken |
| the gate says `www/` differs | build with the same engine and commit; see below |

Under the chat, the panels **Agent graph and origins** and **Execution log** show each call as it happens.

## Style of this code

- Modules are plain JavaScript that the browser loads as written. No package is added to the page.
- A comment says why, not what. Each public method has a comment with its parameters and result.
- A rule lives in `page.js` or `reader.js`, once. Descriptions for models explain a rule; they never replace it.
- Text from a node, a partner or storage goes on the page with `textContent` or an attribute, never `innerHTML`.
- A message to the visitor says what happened and what they can do.

## Publish a change

1. Work on a branch. Commit the source without `www/`.
2. Run `node scripts/build.js`, then commit `www/` alone. The build writes the source commit into the site, so the order
   matters; [../BUILD.md](../BUILD.md#committing-the-output) explains it. An outside contribution leaves `www/` out.
3. Run everything once on the final tree:

   ```sh
   node --test "desk/tests/*.test.mjs" tools/agentify-node.test.mjs
   node scripts/check.js
   node scripts/page-tools-check.js
   node ../agentic-system-core/tools/public-hygiene .
   ```

4. Open a pull request. CI runs the same commands. Merging to `main` publishes the site, usually within a minute.
5. Open the live page and try what you changed. To undo, revert the merge commit in a new pull request.
