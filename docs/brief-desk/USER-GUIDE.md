# Using the Brief Desk

**Summary.** How to find a passage, cite it, and check later whether it has changed; how to use the assistant; what is
sent where; what to do when something does not work. Open the page at
[agenticsystemcore.com/desk/](https://agenticsystemcore.com/desk/).

**Who this is for:** anyone who uses the page. No technical knowledge is needed.

## In one minute, with no key

Three buttons at the top, under **Try it now, with no key**:

1. **Search for "bundle"** shows passages of this site's published text.
2. **Cite the first passage** checks that passage and adds it to your brief.
3. **Check a brief saved on 14 Oct** reads two cited passages again. One has changed since 14 October 2026, and the page
   shows the old sentence and the new one.

**See how it works** on the page has a picture of the system, the life of a passage in four steps, and what the page is
good for, with a question to try for each use.

## By hand

**Search.** Under **Search and collect**, type two to six plain words, choose a node, and press **Search**, or press one
of the example words. To search Systems Graph or Standards Map, tick that site under **Nodes to read** first.

**Cite.** Press **Add to brief** beside a passage. The page checks the text against the digest the node published. If
they do not match, the passage is not added. A brief holds eight cards.

**Keep and share.**

| Button | What it does |
|---|---|
| **Copy the brief as Markdown** | copies the cited text, the addresses and the digests, to paste into your document |
| **Copy a link that re-checks it** | copies a link; whoever opens it sees whether the passages are still the same |
| **Check the brief again** | reads every cited passage now and marks each card |
| **Discard the brief** | empties the brief, after you confirm; it cannot be brought back |

Your brief stays in this browser until you discard it. It is not sent anywhere.

**See it as a graph.** **Open the graph with its peers** opens the graph explorer with the articles of this site, Systems
Graph and Standards Map. Each card of your brief has the link **Open in the graph**, which opens it at that article.

**Check a brief someone sent you.** Open **Check a saved brief**, paste it, and press **Check the saved brief**.

### What the results mean

| Result | Meaning |
|---|---|
| unchanged | the node publishes exactly the same text now |
| changed | the address now has other text |
| moved | the same text is still in that article, at another passage address |
| gone | the article no longer has this passage |
| not checked | the page could not or may not read that node; the reason is shown |

A match means that the text is the same as the one that was cited. It does not mean that the text is true.

## With the assistant

The assistant needs a key for an AI provider. You choose the provider and pay it for what you use.

1. Press **Open AI model settings** and add a key, or use one of the **Connect with** buttons. Two routes were tested:
   an Otari key, and an OpenRouter key with the model `anthropic/claude-haiku-5.5`. **Which key can I use?** on the page
   compares them.
2. Press one of the sample questions, or type your own, and press **Send**.
3. Answer the questions the page asks you:
   - a **dialog** before a card is added or removed, or the brief is discarded;
   - a **card** before another site's assistant is asked. It names the site and shows the start of the request.

An answer can take up to 90 seconds. If the time runs out, ask again, or choose a faster model.

### Questions to try

- "What is a Bundle? Answer from a passage and give its address."
- "Add the passage you used to my brief."
- "Is my brief still current?"
- "Ask the Standards Map what it offers on robots.txt and AI usage preferences."
- "Ask PkgPulse Desk whether the npm package lodash 4.17.20 has known security problems."

The page lists every other site the assistant can ask, with what each is for, under **Other sites the assistant can
ask, each after you agree**, with an **Example** button that puts a question in the chat box. Those answers belong to those sites. This page does not check them, and they cannot be
added to your brief.

### Proposing a correction

You can ask the assistant to have Systems Graph or Standards Map write a proposal that corrects one of their cards. That
site opens its own window, where you read the proposal and type your name and reason. Nothing is published until you
send the proposal to the site's maintainers.

## What goes where

| What | Who receives it |
|---|---|
| the words you search for | nobody: the page downloads the node's passages and searches them in your browser |
| your brief | nobody: it is kept in your browser |
| your messages to the assistant, and the passages it reads | the AI provider you chose |
| your key | that provider only; it is kept in your browser |
| a request to another site's assistant | it runs in your browser with your provider; that site's own server can receive words of the request |
| that you visited | the web host of each site that is read, as with any web page |

**Nodes to read** shows which sites were read and which were asked during your visit.

To remove your key, use **Delete setup** under **Advanced settings** and close the tab.

## When something does not work

| What you see | What to do |
|---|---|
| "Assistant needs your AI provider key" | add a key in **AI model settings** |
| the key is refused | check that the provider and the key belong together; an Otari key for the EU region needs the EU address, which the panel fills in |
| "The agents did not finish within the 90 seconds" | ask again, ask something shorter, or choose a faster model |
| another site "did not answer" | it may be down or slow; the rest of the page is not affected |
| a window did not open for a proposal | allow pop-ups for this site, then ask again |
| "does not match the digest" | the node's files do not agree with each other; do not use that passage, and try later |
| "The assistant could not load" | reload the page; search and the brief work without the assistant |

Questions and problems: [open an issue](https://github.com/andreibesleaga/AgenticSystemCore.com/issues). Report a
security problem privately, as [SECURITY.md](../../SECURITY.md) says.
