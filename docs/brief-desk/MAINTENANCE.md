# Keeping the Brief Desk running

**Summary.** What checks itself, what a person must look at and how often, and what to do when something fails. The
page has no server and no stored visitor data, so there is nothing to back up beyond this repository.

**Who this is for:** whoever looks after the page. **Read after:** the [overview](README.md). The commands assume the
set-up in [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md#set-up).

## What can change without a commit here

| Part | Who changes it | How you notice |
|---|---|---|
| partner sites | their authors | a warning in the weekly check |
| the two peer nodes | their own repositories | the weekly check fails |
| AI models and providers | the providers | the assistant fails or answers badly |
| browsers, WebMCP | browser makers | a visitor reports it, or the browser check fails |
| the runtime's source | the Open Agentic Web project | its repository |

## Regular work

| When | What | How |
|---|---|---|
| every Monday, automatic | `live.yml` reads the three sites and tries whether the partners' networks still load | GitHub marks the run red on a failure; read the warnings of a green run too |
| once a month | ask the assistant one question per agent, with a real key | the sample questions on the page |
| once a month | try the three buttons at the top | no key needed |
| every three months | look for a newer runtime; check the default model still exists | the steps below |
| when GitHub says so | run `live.yml` by hand: GitHub stops scheduled runs after 60 days without activity | Actions, **live**, **Run workflow** |

The same check from your computer, read-only, in less than a minute:

```sh
node scripts/live-check.mjs
```

The browser check, against the built site on your computer:

```sh
node scripts/serve-www.mjs --port 8090 &
CHROME_EXE=<chromium> PW_MODULES=<folder with node_modules/playwright-core> \
  node desk/tests/browser-check.mjs --base http://127.0.0.1:8090
```

## When something fails

### A partner site stops answering

One warning is not a reason to act: free hosts pause. If the warning is there two weeks in a row, or visitors get wrong
answers, take the site out with [Remove a partner site](DEVELOPER-GUIDE.md#remove-a-partner-site). Tell its author in
their repository if there is one. Until then the page works: the assistant says that the site did not answer.

### A partner changes its instructions or behaviour

Run `node desk/tools/check_partner.mjs <address> --origin https://agenticsystemcore.com` and read its network file. If
it now asks for personal data, contacts sites you would not choose, or answers outside its subject, take it out.

### The assistant does not answer at all

1. Try another provider or model in the settings panel. If that works, the fault is at the provider.
2. If the default model is gone, follow [Change the default model](DEVELOPER-GUIDE.md#change-the-default-model).
3. If nothing works, read the browser console. Compare with the last good version: the page's history is in git.

### A node's passages are refused

"Does not match the digest that … publishes" means that the node's passage file and discovery document come from two
different builds, for example because it was read while a new version was being published. Try again after a minute. If
it stays, rebuild and publish that node.

### The live site differs from `www/`

Look at the deployment of the last commit in Cloudflare Pages. Deploy it again there, or push a new commit. A browser may
keep a script or a stylesheet for up to four hours; a forced reload shows the new one. So a new page must also work with
the scripts of the version before it: keep the `id` of an element that `desk/page.js` uses.

### Something harmful is live

Revert the merge commit in a pull request and merge it; the host publishes it in about a minute. To switch off only the
partner sites, empty the `tools` of the agent concerned, remove its partners from the other three places, and build.

## Update the runtime

`desk/runtime/` is a copy of the folder `runtime/` of the agentify-website skill in
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web). Update it only for a reason: a
security fix, a provider that changed, or a feature the page needs.

1. Read the changes in that folder since the commit named in [desk/README.md](../../desk/README.md#licences).
2. Copy the folder over `desk/runtime/`. Apply the default-model change again; each changed file says what it is.
3. Keep `tools/node-bridge/runtime/` and `desk/tools/build_network.mjs` as they are, unless the change needs them. They have
   versions of their own, so that the published peer nodes do not change with this page.
4. Run all tests, the browser check, and the sample questions with a real key, one of them to a partner.
   Do it in the light and in the dark theme: the runtime paints some parts for a light page only, and `desk/desk.css`
   gives each of them a colour per theme. A new part may need the same.
5. Write the new commit and date in `desk/README.md`.

## Security

- No secret is in this repository or in its workflows. A visitor's key never reaches this site.
- The policy for scripts, frames and connections is written in `scripts/build.js` and tested in the gate. Widen it only
  for a named origin.
- Treat a new partner like a new dependency: read it before you add it, and read it again when it changes.
- Reports arrive through private vulnerability reporting, as [SECURITY.md](../../SECURITY.md) says.

## Handing over

A new maintainer needs write access to this repository, access to the Cloudflare Pages project that serves it, and
the repositories of the two peer nodes if they look after those too. Everything else is in this folder. A good first
exercise is to change one sentence in `desk/section.html` and take it through
[Publish a change](DEVELOPER-GUIDE.md#publish-a-change).
