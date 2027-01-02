# AgenticSystemCore.com

The source of **agenticsystemcore.com**, the first public AgenticSystemCore node: the
specification's own pages and plain-language guide, and a small Bundle of vocabulary
Concepts, Clusters, one procedure and the project's own board. It is a node of the
specification it publishes: its discovery document, graph, text files for agents, skill
packs, boards and ledger are written by the reference engine, and the site is checked at
Level 2 before every publish. Cloudflare Pages serves the static files.

**Who this is for:** a contributor to the site's content or its generator. Readers of
the site want [the site itself](https://agenticsystemcore.com); implementers want the
[engine repository](https://github.com/andreibesleaga/agentic-system-core).

## How it is built

`scripts/build.js` writes the HTML pages (their look is the engine's default theme,
`assets/site.css`) and hands the Bundle to the engine (`scripts/engine.js`), which writes
every machine file whose bytes a rule pins. It reads the engine repository checked out
beside this one — `spec/`, `docs/`, `features/`, `ontology/` — from the working tree
until the specification's tag exists, and says which in its first output line.
[docs/BUILD.md](docs/BUILD.md) has the picture.

```bash
node scripts/build.js      # writes build.out (www/)
node scripts/check.js      # the gate: reproducible build, llms vectors, discovery at Level 2,
                           # links, headers, contrast, page tools, public hygiene
```

Needs Node 22.13 or later and the engine repository at `../agentic-system-core` (or
`SITE_ENGINE=<path>`), with its `npm ci` done. `SOURCE_DATE_EPOCH` fixes the build
instant; without it the instant is the commit instant of the specification tag in the engine
repository (the engine's last commit when `SITE_SPEC_SOURCE=worktree`).
Until the engine carries the tag `SITE_SPEC_TAG` names (by default the `spec_version` of `agsc.config.json`, 1.1.0), the build reads the
specification from the engine's working tree, and its last line says so. Once the tag exists, a
build against a later engine needs `SITE_SPEC_SOURCE=worktree`: that tag's registries lack the
adapters a later engine adds, so the front-page check stops the build.

Run both commands with the same `SITE_ENGINE` and `SOURCE_DATE_EPOCH`: the gate rebuilds
the site and compares the result with `www/`, so a variable set on one line only makes the
comparison fail.

Optional lanes. The first needs a browser, with `playwright-core` and `axe-core` installed
**outside** this repository (see its header); the other two need no browser:

```bash
NODE_PATH=<dir>/node_modules CHROME_EXE=<chromium> node scripts/a11y.js   # both colour schemes at 390, 768 and 1280 px, 0 violations expected
node scripts/page-tools-check.js                                        # the ten page tools, no browser needed
node scripts/live-check.mjs                                             # read-only check of the three live nodes (weekly in .github/workflows/live.yml)
```

## Where things are

| Folder | What it holds |
|---|---|
| [content/](content/README.md) | the Bundle's items: vocabulary Concepts, Clusters, a procedure, the project board |
| [site/](site/README.md) | the authored pages that are not items: the guide, about, privacy, the profile page, diagrams, summaries |
| [scripts/](scripts/README.md) | the generator, the gate and the optional lanes |
| [assets/](assets/README.md) | the stylesheet (the engine's default theme, byte for byte), this site's layout stylesheet, the search script, the graph explorer with the two libraries it vendors, the icon, as SVG and as the 180-pixel PNG touch icon, and the preview card a shared link shows |
| [static/](static/README.md) | files another tool writes and the site republishes byte for byte: the signed sustainability report and the frozen copies of the vocabulary |
| [docs/](docs/README.md) | how the site is built, with a diagram, the system around it with what CI runs, and [the Brief Desk explained](docs/brief-desk/README.md) |
| [desk/](desk/README.md) | the Brief Desk page (`/desk/`): its code, its agent network, its tests |
| `www/` | the built site, committed; Cloudflare Pages serves it as is |

## Two switches

- **Output directory.** `build.out` in `agsc.config.json` is `www`, the folder Cloudflare
  Pages publishes: a push to `main` publishes the site. Rebuild and run the gate before
  every commit.
- **The patterns node.** `"x-patterns-node": false` in `agsc.config.json` drops the peer
  link and the sentences that name the second node; `true` (or absent) keeps them.

## Connected with

The Brief Desk page (`/desk/`) runs an Open Agentic Web agent network with two partner networks by the same author,
https://patterns.agenticsystemcore.com/agents/pattern_cards and
https://standards.agenticsystemcore.com/agents/standards_map, and nineteen by other authors, listed in
[desk/README.md](desk/README.md). Its bridge shares passage search,
reading with the digest check, and the citation check with any calling site, so another site can add
`https://agenticsystemcore.com/desk/brief_desk` as a partner without a change here. The engine's MCP
server is in the MCP Registry as `io.github.andreibesleaga/agentic-system-core`; the profile URI is in
the IANA "Profile URIs" registry; the well-known link set is described in
[draft-besleaga-agentic-knowledge-wellknown](https://datatracker.ietf.org/doc/draft-besleaga-agentic-knowledge-wellknown/).

## Contributing

Edit `content/` or `site/`, never the built output. Every page carries a "Propose an edit"
link to its source file here; a change arrives as a pull request, the gate runs, and a
person merges it. [CONTRIBUTING.md](CONTRIBUTING.md) says how, and the
[code of conduct](CODE_OF_CONDUCT.md) applies. Security reports go to this repository's
private vulnerability reporting, as [SECURITY.md](SECURITY.md) says, never to a public issue.

By contributing you sign off under the contributor agreement of the format,
`CONTRIBUTOR-AGREEMENT` in the engine repository (token `CA-v1`): you keep the copyright
in your text and grant the maintainer a non-exclusive licence to publish it here and in
other collections and editions the maintainer makes from this node's items; you may
choose, contribution by contribution, to assign it instead. Your name stays on the item.

## How this is made

This work is written and maintained by Andrei N. Besleaga with the help of AI
assistants. A person decides what is written, an assistant drafts and checks it, and a
person reads, edits and approves everything that is published and answers for it. Every
published item records how its text was made and names the person accountable for it.
Written with AI assistance, reviewed and published by a person.
The assistance covered text, code, figures and diagrams alike. No model runs on the site,
in its build or in its checks. What an assistant or agent writes from this work is its
own output, not a statement by the author.

## What this does not claim

This is the independent work of one person, published as it is, with no warranty of any
kind and no liability for anything that follows from using it. Nothing in it is legal or
professional advice. No standards body, foundation, company or institution named in this
repository has reviewed, approved or is connected with this work, and it is not a document
of the IETF, of the W3C or of any other body. Other product and organisation names are the
marks of their owners and are used only to say what is being talked about.
Every right not expressly granted by the licences is reserved, and nothing here promises
that the work or its addresses will stay available.

## Notice

AgenticSystemCore™ is a trademark of Andrei N. Besleaga. Other names belong to their owners.

---

© 2026 Andrei N. Besleaga. Code: Apache-2.0 (`LICENSE`). Schemas, ontology, identifiers and
the discovery document: CC0-1.0. Prose: the Content Use Terms in `LICENSE-CONTENT`.
