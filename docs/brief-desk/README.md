# The Brief Desk, explained

**Summary.** The Brief Desk is the page [agenticsystemcore.com/desk/](https://agenticsystemcore.com/desk/). A visitor
finds passages in published knowledge, keeps them in a short list of sources (the *brief*), and can check later whether
a cited passage still says the same. Everything works by hand, with no key and no account. A visitor who adds a key for
an AI provider can also ask an assistant, which does the same things and can ask other websites' assistants, each after
the visitor agrees.

This folder explains the page to people who use it, change it, connect to it or keep it running. Nothing in it is
published on the site, and nothing in it needs an AI tool to follow.

## Where to start

| You want to | Read | Minutes |
|---|---|---|
| use the page | [USER-GUIDE.md](USER-GUIDE.md) | 5 |
| understand how it is built | [ARCHITECTURE.md](ARCHITECTURE.md): C4 diagrams in the arc42 order | 20 |
| change it, with a text editor and Node | [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md) | 15 |
| connect your site, or read the same knowledge | [INTEGRATIONS.md](INTEGRATIONS.md) | 10 |
| keep it running | [MAINTENANCE.md](MAINTENANCE.md) | 10 |
| look up a file of the code | [../../desk/README.md](../../desk/README.md) | |

## The idea in one picture

```mermaid
flowchart LR
  V["Visitor"]
  subgraph B["The visitor's browser"]
    P["The page<br/>search, read, check, brief"]
    A["The assistant<br/>five agents"]
  end
  N["Knowledge nodes<br/>passages and their digests"]
  M["AI provider<br/>the visitor's choice and key"]
  O["Other sites' assistants<br/>each after a yes"]
  V -->|"buttons"| P
  V -->|"questions"| A
  A -->|"the same operations as the buttons"| P
  P -->|"reads public files"| N
  A -->|"messages and passages"| M
  A -->|"one short request"| O
```

There is no application server. The site is a set of static files, and all the work happens in the visitor's browser.

## Five facts that explain most of the code

1. **A passage has a fingerprint.** A knowledge node publishes its text in passages, each with the SHA-256 digest of
   that text. The page computes the digest again before it uses a passage.
2. **A brief keeps the fingerprints.** This makes the later check possible: if the text at an address no longer has the
   digest in the brief, the passage has changed.
3. **The buttons and the assistant share one set of rules.** Both call the same methods of one object, `BriefDesk.page`
   in `desk/page.js`. A rule such as "eight cards at most" is written there, not in the assistant's instructions.
4. **The visitor decides.** The page asks before every change the assistant makes to the brief, and before the
   assistant contacts another site. Only the visitor can allow the page to read another node.
5. **The agents are data.** Their names, instructions and tools are in one text file, `desk/brief_desk.hocon`. Changing
   the assistant usually means changing that file, not the code.

## Words used here

| Word | Meaning |
|---|---|
| node, knowledge node | a website that publishes its knowledge in the AgenticSystemCore format, with a discovery document |
| passage | one piece of a node's text, with its own address and digest; the format calls it a *chunk* |
| digest | the SHA-256 fingerprint of a text: another text gives another digest |
| brief | the visitor's list of up to eight cited passages, kept in the browser |
| card | one entry of the brief |
| agent network | a file that describes a group of agents: who they are, what they are told, which tools they have |
| front agent | the agent the visitor talks to, here `desk_assistant` |
| partner | another site's agent network that the assistant can call |
| bridge | a small page that lets another site's agents use a few read operations of this site |
| runtime | the JavaScript in `desk/runtime/` that runs an agent network in a browser |
