#!/usr/bin/env node
// Site v0 gate: `node scripts/check.js`, before the output is committed and again on the commit
// that holds it. Exit 0 pass, 1 fail.
// No network. Checks: (0) every page has a summary line, every diagram a name and a caption, every rule its trace line, no e-mail address; (1) determinism — two builds are byte-identical and equal the committed
// www/, both run at the commit the output's content version names when only www/ changed since; (2) the llms layout against vectors disc-0013/disc-0014 of the specification;
// (3) the discovery document with the engine's tools/validate-wellknown at Level 0;
// (3b) every frozen copy of the vocabulary under /ns/<version>/ by SHA-256, beside the copy of the
// current version;
// (4) every HTML page: structure, accessibility basics, unique ids, internal links and
// fragments, no third-party loads, CSP-compatible markup, the 100 KB budget; (4a) every active
// rule of spec/ anchored exactly once under /specs/, and every link to a rule id — in a page, in
// the graph, in a machine view — landing on the page that carries it, since a section over the
// page budget is published in parts; (4b) every diagram: no arrow runs through a box or over a
// label it does not start or end at; (5) machine files: JSON parses, NFC, one trailing LF,
// _headers and _redirects content, sitemap targets; (6) WCAG contrast of the colour tokens in
// both schemes; (7) the page tools; (8) the content gate, scripts/check-content.js; (9) the release
// gate, scripts/check-release.js; (5a) the graph explorer: the vendored libraries by SHA-256, the
// SRI hashes of its scripts, no host in its own code, the policy of its two addresses; (4c) every
// chunk of /chunks.jsonl on its item page, and the anchor of each heading chunk on its heading;
// (5b) the views of specification 1.1 the engine builds for this node: the query page /query/ with
// its engine, its ten examples and its own policy, the graph explorer of /clusters/, /chunks-index.toon,
// and the preview card every page names for a shared link.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '..');
const ENGINE = path.resolve(ROOT, process.env.SITE_ENGINE || '../agentic-system-core');
const SPEC_TAG = process.env.SITE_SPEC_TAG || JSON.parse(fs.readFileSync(path.join(ROOT, 'agsc.config.json'), 'utf8')).spec_version;
// The same parameter scripts/build.js reads: the vectors come from the release tag, and from the
// engine's working tree while the candidate has not been tagged yet.
const tagExists = cp.spawnSync('git', ['-C', ENGINE, 'rev-parse', '-q', '--verify', `${SPEC_TAG}^{commit}`], { stdio: 'ignore' }).status === 0;
const SPEC_SOURCE = process.env.SITE_SPEC_SOURCE || (tagExists ? 'tag' : 'worktree');
const engineFile = p => SPEC_SOURCE === 'tag'
  ? cp.execFileSync('git', ['-C', ENGINE, 'show', `${SPEC_TAG}:${p}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  : fs.readFileSync(path.join(ENGINE, p), 'utf8');
const WWW = path.join(ROOT, (JSON.parse(fs.readFileSync(path.join(ROOT, 'agsc.config.json'), 'utf8')).build || {}).out || 'www'); // build.out in agsc.config.json (README)
const fails = [];
// The rules whose source carries no trailing trace bracket: AGSC-05-26 ends in a table. (AGSC-05-34 carries
// its bracket on a line of its own after its SPARQL block; the renderer reads it there, AGSC-09-91.)
const NO_TRACE_IN_SOURCE = new Set(['AGSC-05-26']);
// AGSC-06-05/06-17: the only <script> elements any page may carry — all same-origin, all classic,
// all deferred, none inline. The four page-tool files are the engine's own emitted bytes;
// `node scripts/page-tools-check.js` proves that and runs them.
const ALLOWED_SCRIPTS = new Set([
  '<script src="/assets/theme.js">', // the theme switcher (engine default theme)
  '<script src="/assets/search.js" defer>',
  '<script src="/compose/agsc-core.js" defer>',
  '<script src="/compose/agsc-page-tools.js" defer>',
  '<script src="/compose/agsc-compose.js" defer>',
  '<script src="/compose/webmcp.js" defer>',
  // the engine's own page scripts of the two 1.1 views (section 5b)
  '<script src="/query/agsc-query.js" defer>',
  '<script src="/clusters/agsc-explorer.js" defer>',
]);
// The graph explorer's scripts on / and /graph/ carry an SRI hash; section (5a) checks each tag exactly.
const GX_SCRIPT = /^<script src="\/assets\/(?:graph-data\.js|graph-explorer\.js|vendor\/force-graph-1\.52\.0\.min\.js)" integrity="sha384-[A-Za-z0-9+/]{64}" defer>$/;
const ok = (c, m) => { if (!c) fails.push(m); };
// The operator's private e-mail address must never be built into the site. The repository does not hold it:
// only SHA-256 hashes of its pieces, each with its length. A piece is the text just before an "@" (two forms
// of the local part) or just after it (the mail domain); the comparison is on lower-case text, as the check
// that this replaces was. Proof that it still catches a leak: build a page that holds the address and run
// this check (it must fail), then remove the page.
const OPERATOR_BEFORE_AT = [[23, 'da4fea830e538f1a0849c95ada9e62320cb6c9865dcb6d3c6637d39e1cad03bd'], [9, '8eb72e1d13b470142993d770b2236b6944ce02ced2699db02016a2a30d0ad753']];
const OPERATOR_AFTER_AT = [[9, '591bfe88c880df9685d3e298cac2271681a78e017441426ae3d5bd6c73cd3db7']];
const sha256Hex = (t) => require('crypto').createHash('sha256').update(t).digest('hex');
function leaksOperatorAddress(text) {
  const low = text.toLowerCase();
  for (let at = low.indexOf('@'); at !== -1; at = low.indexOf('@', at + 1)) {
    for (const [len, sha] of OPERATOR_BEFORE_AT) if (at >= len && sha256Hex(low.slice(at - len, at)) === sha) return true;
    for (const [len, sha] of OPERATOR_AFTER_AT) if (sha256Hex(low.slice(at + 1, at + 1 + len)) === sha) return true;
  }
  return false;
}
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]).sort();
const rel = f => path.relative(WWW, f).split(path.sep).join('/');

// (1) determinism
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agsc-site-'));
// Removed on every way out — a failed build throws before the end of this file.
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
// WHERE THE TWO BUILDS RUN. The output records its content version (AGSC-04-25), which names the
// commit the build ran on; the output itself is committed one commit later, so a build at HEAD
// would name that later commit and never equal the committed bytes. When the output names another
// commit and this tree differs from it only inside the output folder, both builds run in a scratch
// checkout of that commit (scripts/built-commit.js); otherwise they run here, as before.
const BUILT = require('./built-commit.js').resolve({ root: ROOT, out: WWW });
const BUILD_ROOT = BUILT.use ? require('./built-commit.js').checkoutAt(ROOT, BUILT.commit, path.join(tmp, 'built-commit')) : ROOT;
const build = out => cp.execFileSync(process.execPath, [path.join(BUILD_ROOT, 'scripts', 'build.js'), '--out', out], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SITE_ENGINE: ENGINE } });
build(path.join(tmp, 'a')); build(path.join(tmp, 'b'));
const same = (x, y) => { try { cp.execFileSync('diff', ['-r', x, y], { stdio: 'pipe' }); return true; } catch (e) { return e.stdout.toString().split('\n').slice(0, 5).join('\n'); } };
const d1 = same(path.join(tmp, 'a'), path.join(tmp, 'b'));
ok(d1 === true, `build is not reproducible (AGSC-04-02):\n${d1}`);
const d2 = fs.existsSync(WWW) ? same(path.join(tmp, 'a'), WWW) : 'www/ missing';
const stale = BUILT.commit && BUILT.differs.length
  ? `the committed output names content version ${BUILT.recorded}, built at ${BUILT.commit.slice(0, 12)}, and this tree differs from that commit outside the output folder in ${BUILT.differs.length} path(s), first ${BUILT.differs[0]}: rebuild, then commit the output on its own.\n`
  : '';
ok(d2 === true, `committed output directory differs from a fresh build — run node scripts/build.js:\n${stale}${d2}`);

// (2) llms vectors
const llms = require('./llms.js');
const provenanceLines = require(path.join(ENGINE, 'src/knowledge/provenance-header.js')).provenanceLines;
// disc-0006 and disc-0007 were WITHDRAWN at rc.6 and replaced by disc-0013 and disc-0014, which carry
// the `bundle_version:` and `assistance:` lines; those two were withdrawn for 1.1 and replaced by the
// pair below (the summary before the provenance block, the link text escaped). A withdrawn vector
// has no expected output, so a build that still named an old pair would have proved nothing at all.
for (const f of ['disc-0024-llms-txt-byte-layout-1-1', 'disc-0025-llms-full-1-1']) {
  const v = JSON.parse(engineFile(`tests/vectors/discovery/${f}.json`));
  ok(v.expected.withdrawn === undefined, `llms vector ${f} is withdrawn — name the vector that replaced it`);
  const i = v.input;
  const out = llms({ title: i.bundle.title, base: i.bundle.base, description: i.bundle.description, license_prose: i.bundle.license_prose, terms: 'LicenseRef-AgenticSystemCore-Content-Use-1.0', spec_version: i.spec_version, bundle_version: i.bundle_version, generated_at: i.generated_at, clusters: i.clusters || [], items: i.items.map(x => ({ ...x, type: 'concept', iri: `${i.bundle.base}concepts/${x.slug}/` })), provenanceLines });
  const exp = v.expected.output !== undefined ? { index: v.expected.output } : { index: v.expected.llms_txt, full: v.expected.llms_full_txt };
  for (const k of Object.keys(exp)) ok(out[k] === exp[k], `llms layout fails vector ${v.id || f} (${k})`);
}

// (3) discovery document
const validator = path.join(ENGINE, 'tools', 'validate-wellknown');
// Every SKILL.md opens with YAML frontmatter that agent runtimes and editors parse. A plain
// (unquoted) value must not hold ": " (or a colon before a tab or at its end) or " #", nor start with a YAML indicator, or the whole
// frontmatter fails to parse (the engine writes descriptions unquoted).
{
  const skillFiles = fs.readdirSync(path.join(WWW, 'skills'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(WWW, 'skills', d.name, 'SKILL.md'));
  for (const f of [...skillFiles, path.join(WWW, 'agent-skill', 'agentic-system-core', 'SKILL.md')]) {
    if (!fs.existsSync(f)) continue;
    const m = /^---\n([\s\S]*?)\n---\n/.exec(fs.readFileSync(f, 'utf8'));
    if (!m) { fails.push(`${path.relative(WWW, f)}: no frontmatter`); continue; }
    for (const line of m[1].split('\n')) {
      const kv = /^([A-Za-z_-]+): (.*)$/.exec(line);
      if (!kv || /^["'|>]/.test(kv[2])) continue; // quoted or block values are fine
      if (/:(?:[ \t]|$)|[ \t]#|^[-?:,[\]{}#&*!%@`]/.test(kv[2])) fails.push(`${path.relative(WWW, f)}: frontmatter ${kv[1]} is not valid plain YAML (quote it or reword it): ${kv[2].slice(0, 60)}`);
    }
  }
}
if (!fs.existsSync(validator)) fails.push(`validator not found: ${validator}`);
else {
  // at Level 0 as before, AND at Level 2, which the document now satisfies because the
  // node publishes the graph in three serialisations, the NOW page, the chunk export and the
  // skill packs, and carries the RFC 9530 digest of every artefact it links.
  for (const level of ['0', '2']) {
    const r = cp.spawnSync(process.execPath, [validator, path.join(WWW, '.well-known', 'knowledge-linkset'), '--level', level, '--json'], { encoding: 'utf8' });
    let env = null; try { env = JSON.parse(r.stdout); } catch { /* reported below */ }
    ok(r.status === 0 && env && env.status === 'pass', `validate-wellknown --level ${level} failed: ${r.stdout}${r.stderr}`);
  }
  // AGSC-06-08a: a declared digest must be the digest of the bytes actually served. A document
  // that says `sha-256=:…:` about a file nobody compared is a promise, not a check.
  const doc = JSON.parse(fs.readFileSync(path.join(WWW, '.well-known', 'knowledge-linkset'), 'utf8'));
  let checked = 0;
  for (const links of Object.values(doc.linkset[0])) {
    if (!Array.isArray(links)) continue;
    for (const link of links) {
      if (!link || !Array.isArray(link.digest) || typeof link.href !== 'string') continue;
      const route = link.href.replace(/^https:\/\/agenticsystemcore\.com/, '');
      const f = path.join(WWW, route.replace(/\/$/, '/index.html'));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { fails.push(`the discovery document declares a digest for ${route}, which this build does not serve`); continue; }
      const want = `sha-256=:${require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('base64')}:`;
      ok(link.digest[0] === want, `the declared digest of ${route} is not the digest of the bytes served (AGSC-06-08a)`);
      checked++;
    }
  }
  ok(checked >= 8, `only ${checked} declared digests were checked — the discovery document should carry one per artefact link (AGSC-06-08a)`);
}

// (3a) the vocabulary documents, against the engine's own generator
// `tools/gen-ns` derives /ns/context.jsonld, /ns/agsc.ttl and /ns/agsc.rdf from ontology/agsc.ttl
// and, with --check, compares them with the bytes a site publishes. Zero errors AND zero warnings
// is the bar: a warning here means this site carries a second derivation of a file the engine
// already derives, which is exactly the drift removed. The generator and its inputs come from the
// same specification source the build used: at the tag in tag mode (an archive of the tag's
// `tools/gen-ns`, `ontology/`, `spec/` and `package.json`, with the engine's installed libraries),
// from the working tree otherwise, so that a vocabulary changed in the working tree does not fail a
// build that publishes the tagged one.
{
  let root = ENGINE;
  if (SPEC_SOURCE === 'tag') {
    root = path.join(tmp, 'gen-ns-root');
    fs.mkdirSync(root);
    const archive = cp.spawnSync('git', ['-C', ENGINE, 'archive', '--format=tar', SPEC_TAG, 'tools/gen-ns', 'ontology', 'spec', 'package.json'], { maxBuffer: 256 * 1024 * 1024 });
    if (archive.status === 0) cp.execFileSync('tar', ['-x', '-C', root], { input: archive.stdout });
    else fails.push(`cannot archive the vocabulary generator at tag ${SPEC_TAG}: ${String(archive.stderr)}`);
  }
  const gen = path.join(root, 'tools', 'gen-ns');
  if (!fs.existsSync(gen)) fails.push(`generator not found: ${gen}`);
  else {
    const childEnv = { ...process.env, NODE_PATH: [path.join(ENGINE, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) };
    const r = cp.spawnSync(process.execPath, [gen, '--check', path.join(WWW, 'ns'), '--json', root], { encoding: 'utf8', env: childEnv });
    let env = null; try { env = JSON.parse(r.stdout); } catch { /* reported below */ }
    ok(r.status === 0 && env && env.status === 'pass' && env.counts.error === 0 && env.counts.warn === 0,
      `gen-ns --check on /ns/ is not clean: ${r.stdout}${r.stderr}`);
  }
}

// (4) HTML pages
// Public means clean: the engine's hygiene sweep over this repository and its built
// output (private paths and names, process vocabulary, secrets, e-mail addresses,
// personal data, forbidden wording, owner-addressed files, links to absent files).
// The allowed hits and their reasons are in `.public-hygiene.json`.
{
  const hygiene = path.join(ENGINE, 'tools', 'public-hygiene');
  if (!fs.existsSync(hygiene)) fails.push(`hygiene sweep not found: ${hygiene}`);
  else {
    const r = cp.spawnSync(process.execPath, [hygiene, ROOT], { encoding: 'utf8' });
    if (r.status !== 0) fails.push(`public-hygiene: exit ${r.status}\n${(r.stderr || '').split('\n').slice(0, 20).join('\n')}`);
  }
}

// The generator's own knobs never carry the engine's `AGSC_` prefix: the engine reads every
// `AGSC_*` name of the process environment as a configuration override (AGSC-01-37, AGSC-09-09)
// and refuses one it does not know (`AGSC-E004`), and every script here hands its environment to
// the engine's child processes. So a knob of this repository — in a script or in a workflow's
// `env:` block — is named `SITE_*` (or `ENGINE_REF`), never `AGSC_*`.
{
  const scripts = fs.readdirSync(path.join(ROOT, 'scripts')).filter(f => f.endsWith('.js')).map(f => path.join(ROOT, 'scripts', f));
  for (const f of scripts) {
    const hit = /process\.env\.(AGSC_[A-Z0-9_]+)/.exec(fs.readFileSync(f, 'utf8'));
    ok(hit === null, `${path.relative(ROOT, f)} reads ${hit && hit[1]}: a knob of this repository must not carry the engine's AGSC_ prefix (the engine refuses it as an unknown override, AGSC-E004)`);
  }
  const workflows = path.join(ROOT, '.github', 'workflows');
  for (const f of fs.existsSync(workflows) ? fs.readdirSync(workflows).filter(f => /\.ya?ml$/.test(f)) : []) {
    const hit = /^\s+(AGSC_[A-Z0-9_]+):\s/m.exec(fs.readFileSync(path.join(workflows, f), 'utf8'));
    ok(hit === null, `.github/workflows/${f} sets ${hit && hit[1]} in an env block: the engine's child processes would refuse it (AGSC-E004)`);
  }
}

const files = fs.existsSync(WWW) ? walk(WWW) : [];
const exists = p => fs.existsSync(p) && fs.statSync(p).isFile();
const targetFile = urlPath => {
  const p = decodeURIComponent(urlPath);
  const f = path.join(WWW, p);
  if (p.endsWith('/')) return exists(path.join(f, 'index.html')) ? path.join(f, 'index.html') : null;
  return exists(f) ? f : null;
};
// (3b) the versioned copies of the vocabulary (AGSC-05-25, AGSC-00-16). A published versioned
// copy never changes, and it stays served when a later version is published beside it. Each
// frozen copy is a static input of this site, static/ns/<version>/ (static/README.md), holding
// exactly the four files below, each with the SHA-256 recorded here: the bytes as published. The
// build serves those bytes under /ns/<version>/ with a page of its own, and serves the copy of the
// current version, the one /ns/agsc.ttl names in owl:versionInfo, beside them.
const FROZEN_NS = {
  '1.0.0': {
    'agsc.nt': '9ae8f57c417314d98299b8f81a2fa11dcb0d3c5b30a1b3b843a857c83c636a48',
    'agsc.rdf': 'ce91aa51aed5536ba7bb5c657bf39c729589fb9a491500995b18297906ae1905',
    'agsc.ttl': '1e36cf86f48430a0a9c7c93d9dc773cc1f9f821d85723ff2a79c0888c6ebd08d',
    'context.jsonld': '8f25f2d250db309a2462c62a24e776bfb450252efce631b17832f52658438030',
  },
  '1.0.0-draft.1': {
    'agsc.nt': 'e9e04762e90d609207b4a85bacd8c5dc3b257b93f2eee26b0dfcf7b8a68ab2f4',
    'agsc.rdf': 'b79f375dfc15915ce8f10236895233bc444640628ba89871ddf6d0e285e433fd',
    'agsc.ttl': '45c958a3f1adc7e51de1bfd5c83b1a19c4e3a7431611ffcbe45c54c2e3eab87a',
    'context.jsonld': '8f25f2d250db309a2462c62a24e776bfb450252efce631b17832f52658438030',
  },
};
const VOCABULARY_FILES = ['agsc.nt', 'agsc.rdf', 'agsc.ttl', 'context.jsonld'];
let currentVocabulary = null;
{
  const sha = b => require('crypto').createHash('sha256').update(b).digest('hex');
  const staticNs = path.join(ROOT, 'static', 'ns');
  for (const v of fs.existsSync(staticNs) ? fs.readdirSync(staticNs).sort() : []) {
    ok(Object.hasOwn(FROZEN_NS, v), `static/ns/${v}/ is a frozen vocabulary copy whose SHA-256 values scripts/check.js does not record`);
  }
  for (const [v, want] of Object.entries(FROZEN_NS)) {
    const dir = path.join(staticNs, v);
    const held = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
    ok(held.join(', ') === VOCABULARY_FILES.join(', '), `static/ns/${v}/ must hold exactly ${VOCABULARY_FILES.join(', ')}; it holds ${held.join(', ') || 'nothing'} (AGSC-05-25)`);
    for (const f of VOCABULARY_FILES) {
      const src = path.join(dir, f), out = path.join(WWW, 'ns', v, f);
      if (exists(src)) ok(sha(fs.readFileSync(src)) === want[f], `static/ns/${v}/${f} is not the copy as published: its SHA-256 is not ${want[f]}; a published versioned copy never changes (AGSC-05-25, AGSC-00-16)`);
      ok(exists(out) && sha(fs.readFileSync(out)) === want[f], `/ns/${v}/${f} is missing or is not the frozen copy (AGSC-05-25, AGSC-00-16)`);
    }
    ok(exists(path.join(WWW, 'ns', v, 'index.html')), `missing route: /ns/${v}/ (AGSC-05-25)`);
  }
  const top = path.join(WWW, 'ns', 'agsc.ttl');
  const m = exists(top) ? /owl:versionInfo\s+"([^"]+)"/.exec(fs.readFileSync(top, 'utf8')) : null;
  ok(m !== null, '/ns/agsc.ttl is missing or declares no owl:versionInfo (AGSC-05-25)');
  if (m) {
    currentVocabulary = m[1];
    for (const f of VOCABULARY_FILES) {
      const copy = path.join(WWW, 'ns', currentVocabulary, f);
      ok(exists(copy) && fs.readFileSync(copy).equals(fs.readFileSync(path.join(WWW, 'ns', f))), `/ns/${currentVocabulary}/${f} is missing or differs from /ns/${f}: the copy of the current version is the same bytes (AGSC-05-25, AGSC-06-32)`);
    }
    ok(exists(path.join(WWW, 'ns', currentVocabulary, 'index.html')), `missing route: /ns/${currentVocabulary}/ (AGSC-05-25)`);
  }
}
// (4a) the page each rule lives on. A section over the page budget is published in parts
// (AGSC-06-21; scripts/build.js, "the layout of the specification pages"), so the page a rule
// lives on is a fact of the build, not of the section's name. Every active rule of spec/ has
// exactly one anchor under /specs/, and every link to a rule id must land on that page.
const engineList = dir => (SPEC_SOURCE === 'tag'
  ? cp.execFileSync('git', ['-C', ENGINE, 'ls-tree', '--name-only', `${SPEC_TAG}:${dir}`], { encoding: 'utf8' }).split('\n')
  : fs.readdirSync(path.join(ENGINE, dir))).filter(Boolean).sort();
const RULE_PAGE = new Map(); // rule id or error code -> the built page that anchors it
const RULE_ID = /^AGSC-(?:\d{2}-\d{2,3}[a-z]?|E\d{3})$/;
let retiredAnchors = 0;
for (const f of files.filter(f => /^specs\/.*index\.html$/.test(rel(f)))) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/<(?:li|tr) id="(AGSC-(?:\d{2}-\d{2,3}[a-z]?|E\d{3}))"(?: class="rule-item( retired)?")?>/g)) {
    if (RULE_PAGE.has(m[1])) fails.push(`${rel(f)}: ${m[1]} is anchored a second time (first on ${rel(RULE_PAGE.get(m[1]))})`);
    else RULE_PAGE.set(m[1], f);
    if (m[2]) retiredAnchors++;
  }
}
const activeRules = new Set(), retiredRules = new Set();
for (const f of engineList('spec').filter(f => /^\d{2}-[a-z0-9-]+\.md$/.test(f)))
  for (const m of engineFile(`spec/${f}`).matchAll(/^\s*- \*\*(AGSC-\d{2}-\d{2,3}[a-z]?)\*\*(\s*\*\((?:retired at |reserved:))?/gm)) (m[2] ? retiredRules : activeRules).add(m[1]);
for (const id of activeRules) ok(RULE_PAGE.has(id), `active rule ${id} has no anchor under /specs/`);
for (const [id, f] of RULE_PAGE) if (!id.startsWith('AGSC-E')) ok(activeRules.has(id) || retiredRules.has(id), `${rel(f)}: anchors ${id}, which spec/ does not define`);
const activeAnchors = [...RULE_PAGE.keys()].filter(id => activeRules.has(id)).length;
const specPageCount = new Set([...RULE_PAGE.values()]).size;
/** The page a rule link must land on, as a route, for a message. */
const routeOf = f => '/' + rel(path.dirname(f)) + '/';
const idsOf = new Map();
const idsIn = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
for (const f of files.filter(f => f.endsWith('.html'))) idsOf.set(f, new Set(idsIn(fs.readFileSync(f, 'utf8'))));
// The Brief Desk (desk/README.md): its bridge page is the agent runtime's own frame page, loaded hidden
// by other sites, not a page of this site; the page /desk/ loads the runtime as two module scripts,
// and webmcp-tools.js, which offers the page's actions to a WebMCP assistant.
const DESK_BRIDGE = 'desk/bridge/action-bridge.html';
const DESK_MODULES = new Set(['<script type="module" src="/desk/page.js">', '<script type="module" src="/desk/site.js">', '<script type="module" src="/desk/webmcp-tools.js">']);
for (const f of files.filter(f => f.endsWith('.html') && rel(f) !== DESK_BRIDGE)) {
  const r = rel(f), h = fs.readFileSync(f, 'utf8');
  const E = m => fails.push(`${r}: ${m}`);
  if (Buffer.byteLength(h) > 100 * 1000) E("exceeds the 100 KB page budget (AGSC-06-21)");
  if (!h.startsWith('<!doctype html>\n<html lang="en">')) E('doctype or lang missing');
  if ((h.match(/<h1[\s>]/g) || []).length !== 1) E('must have exactly one h1');
  if (!/<title>[^<]{3,}<\/title>/.test(h)) E('title missing');
  if (!/<meta name="description" content="[^"]{10,}">/.test(h)) E('meta description missing');
  if (r !== '404.html' && !/<link rel="canonical" href="https:\/\/agenticsystemcore\.com\/[^"]*">/.test(h)) E('canonical missing');
  if (!h.includes('<link rel="describedby" href="/.well-known/knowledge-linkset" type="application/linkset+json">')) E('describedby link missing (AGSC-06-25)');
  if (!h.includes('<a class="skip" href="#main">') || !h.includes('<main id="main"')) E('skip link or main landmark missing');
  // The site's own layout (assets/layout.css: one container for the header, the page and the
  // footer) is loaded on every page this generator writes, right after the engine theme it
  // overrides. The board pages (boards/…) are the engine's bytes, adopted unchanged: they keep the
  // engine theme alone until the engine's page shell aligns its own columns.
  if (!r.startsWith('boards/') && !h.includes('<link rel="stylesheet" href="/assets/site.css">\n<link rel="stylesheet" href="/assets/layout.css">\n')) E('does not load /assets/layout.css right after /assets/site.css');
  const ids = idsIn(h); const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) E(`duplicate ids: ${[...new Set(dup)].slice(0, 5).join(', ')}`);
  for (const m of h.matchAll(/<script(?![^>]*type="application\/ld\+json")[^>]*>/g)) if (!ALLOWED_SCRIPTS.has(m[0]) && !GX_SCRIPT.test(m[0]) && !(r === 'desk/index.html' && DESK_MODULES.has(m[0]))) E(`script other than the same-origin search and page-tool scripts: ${m[0]} (AGSC-06-05, CSP)`);
  if (!/<p class="summary"><strong>Summary<\/strong>[^<]{20,}<\/p>/.test(h)) E('summary line missing after the heading');
  for (const m of h.matchAll(/<figure class="diagram">([\s\S]*?)<\/figure>/g)) { if (!/<svg [^>]*role="img" aria-label="[^"]{20,}"/.test(m[1])) E('diagram without an accessible name'); if (!/<figcaption>[^<]{20,}<\/figcaption>/.test(m[1])) E('diagram without a caption'); }
  // Every rule carries a trailing trace bracket in the source except the ones listed (their source has none), so a missing trace line is a rendering defect.
  for (const m of h.matchAll(/<li id="(AGSC-\d{2}-\d{2,3}[a-z]?)" class="rule-item[^"]*">[\s\S]*?(?=<li id="AGSC-|<h[1-6] |<\/main>)/g)) if (!m[0].includes('<span class="trace">') && !m[0].includes('retired') && !NO_TRACE_IN_SOURCE.has(m[1])) E(`rule ${m[1]} rendered without its traceability line`);
  if (/\sstyle="|<style[\s>]/.test(h)) E('inline style present (CSP style-src \'self\')');
  if (/\son[a-z]+="/.test(h)) E('inline event handler present');
  for (const m of h.matchAll(/<(?:img|script|iframe|source|audio|video)[^>]*\ssrc="([^"]+)"/g)) if (/^[a-z]+:/i.test(m[1])) E(`third-party load: ${m[1]} (AGSC-06-05)`);
  for (const m of h.matchAll(/<link rel="(stylesheet|icon|preload|modulepreload)" href="([^"]+)"/g)) if (/^[a-z]+:/i.test(m[2])) E(`third-party load: ${m[2]} (AGSC-06-05)`);
  for (const m of h.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) E('img without alt (AGSC-06-20)');
  for (const m of h.matchAll(/<th(?=[\s>])([^>]*)>/g)) if (!/scope="(col|row)"/.test(m[1])) E('th without scope');
  const levels = [...h.matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]));
  for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) { E(`heading level skips from h${levels[i - 1]} to h${levels[i]}`); break; }
  for (const m of h.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    const href = m[1].replace(/&amp;/g, '&');
    if (/^(https?:|mailto:)/.test(href)) continue;
    const [address, frag] = href.split('#');
    const p = address.split('?')[0]; // a query, such as /graph/?depth=1, does not choose the file
    const tf = p === '' ? f : targetFile(p);
    if (!tf) { E(`broken internal link: ${href}`); continue; }
    // The query page's share link keeps the query in its fragment, `#query=…` (AGSC-06-39 (e)): it names no element.
    if (r === 'query/index.html' && p === '' && /^query=/.test(frag || '')) continue;
    if (frag !== undefined && frag !== '' && tf.endsWith('.html') && !idsOf.get(tf).has(frag)) E(`broken fragment: ${href}`);
    else if (frag !== undefined && RULE_ID.test(frag) && RULE_PAGE.has(frag) && RULE_PAGE.get(frag) !== tf) E(`rule link lands on the wrong page: ${href} — ${frag} is on ${routeOf(RULE_PAGE.get(frag))} (AGSC-06-21 parts)`);
  }
}

// (4b) diagram geometry: no arrow runs through a box, or over a label, that it does not start or
// end at. The compiler (scripts/diagram.js) clips an arrow to the borders of its two boxes, so an
// arrow that touches a box's inside, or a label's extent, anywhere else draws over another box or
// its text. Read from the inline SVG each page carries: boxes are the `rx="6"` rectangles and the
// circles (a region, `rx="8"`, is a dashed boundary that arrows cross on purpose), arrows are the
// paths with an arrowhead, labels are the text lines outside every box, their width estimated
// with the compiler's own glyph table. A box or label is shrunk by a small margin first, so an
// arrow that ends on a border, or passes along one, is not a crossing.
const diagramCrossings = svg => {
  const attr = (tag, n) => { const m = new RegExp(`\\s${n}="([^"]*)"`).exec(tag); return m === null ? NaN : Number(m[1]); };
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const boxes = [...svg.matchAll(/<rect\b[^>]*>/g)].filter(m => /\srx="6"/.test(m[0]))
    .map(m => ({ x: attr(m[0], 'x'), y: attr(m[0], 'y'), w: attr(m[0], 'width'), h: attr(m[0], 'height'), lines: [] }))
    .concat([...svg.matchAll(/<circle\b[^>]*>/g)].map(m => { const r = attr(m[0], 'r'); return { x: attr(m[0], 'cx') - r, y: attr(m[0], 'cy') - r, w: 2 * r, h: 2 * r, lines: [] }; }));
  const labels = [];
  for (const m of svg.matchAll(/<text x="([^"]+)" y="([^"]+)" font-size="([^"]+)"(?: text-anchor="(start|end)")?>([^<]*)<\/text>/g)) {
    const x = Number(m[1]), y = Number(m[2]), size = Number(m[3]), text = unesc(m[5]);
    const inside = boxes.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (inside) { inside.lines.push(text); continue; }
    const w = textW(text, size), x0 = m[4] === 'start' ? x : m[4] === 'end' ? x - w : x - w / 2;
    labels.push({ x: x0, y: y - size * 0.75, w, h: size * 0.95, what: `the label "${text}"` });
  }
  const shapes = boxes.map(b => ({ ...b, what: `the box "${b.lines.join(' ')}"` })).concat(labels);
  // Liang–Barsky: does the segment a–b enter the inside of rectangle s shrunk by `margin` (a
  // negative margin grows it: a label's width is an estimate, so it gets 2 px of room)?
  const enters = (a, b, s, margin) => {
    const dx = b.x - a.x, dy = b.y - a.y; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, a.x - (s.x + margin)], [dx, s.x + s.w - margin - a.x], [-dy, a.y - (s.y + margin)], [dy, s.y + s.h - margin - a.y]]) {
      if (p === 0) { if (q <= 0) return false; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return t1 - t0 > 1e-9;
  };
  const found = []; let arrows = 0;
  for (const m of svg.matchAll(/<path d="([^"]+)" marker-end="[^"]*"[^>]*>/g)) {
    arrows++;
    const pts = [...m[1].matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(p => ({ x: Number(p[1]), y: Number(p[2]) }));
    const crossed = new Set();
    for (let i = 1; i < pts.length; i++) for (const s of shapes) if (enters(pts[i - 1], pts[i], s, s.lines ? 1 : -2)) crossed.add(s.what);
    for (const what of crossed) found.push(`the arrow ${m[1]} runs through ${what}`);
  }
  return { found, arrows };
};
const { compile: compileDiagram, textW } = require('./diagram.js');
// The check must see a crossing when there is one: a known-bad and a known-good figure first.
{
  const head = 'label "a figure that tests the geometry check"\ncaption "a figure that tests the geometry check"\n';
  const bad = diagramCrossings(compileDiagram('geometry-bad', `${head}box a 16 100 60 40 "a" acc\nbox b 100 100 60 40 "b"\nbox c 184 100 60 40 "c"\narrow a c\nbox d 16 20 60 40 "d"\nbox e 184 20 60 40 "e"\ntext 130 44 "over"\narrow d e\n`).svg);
  ok(bad.found.length === 2 && bad.found.some(f => f.includes('the box "b"')) && bad.found.some(f => f.includes('the label "over"')), `the diagram geometry check does not see an arrow through a box and over a label: ${JSON.stringify(bad.found)}`);
  const good = diagramCrossings(compileDiagram('geometry-good', `${head}box a 16 100 60 40 "a" acc\nbox b 100 100 60 40 "b"\nbox c 184 100 60 40 "c"\narrow a c via=46,60;214,60\ntext 130 52 "over"\narrow b a\n`).svg);
  ok(good.found.length === 0 && good.arrows === 2, `the diagram geometry check reports a crossing where there is none: ${JSON.stringify(good.found)}`);
}
let diagramArrows = 0;
for (const f of files.filter(f => f.endsWith('.html'))) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/<figure class="diagram"[^>]*>([\s\S]*?)<\/figure>/g)) {
    const id = (/<marker id="ar-([^"]+)"/.exec(m[1]) || [])[1];
    const { found, arrows } = diagramCrossings(m[1]);
    diagramArrows += arrows;
    for (const x of found) fails.push(`${rel(f)}: diagram ${id} (site/diagrams/${id}.diagram): ${x}; re-route it with via= or move the boxes`);
  }
}
ok(diagramArrows > 0, 'no diagram arrow found on any page: the diagram geometry check read nothing');

// (4c) the chunk anchors (AGSC-06-28, AGSC-06-30): every chunk of /chunks.jsonl has its item page
// on this node, and every chunk that begins with a heading has its `#chunk-<16 hex>` anchor, an
// empty <span> opening that heading, exactly once on its page (scripts/chunk-anchors.js).
let chunkTotal = 0, chunkAnchorCount = 0;
{
  const chunkAnchors = require('./chunk-anchors.js');
  const SITE_BASE = String((JSON.parse(fs.readFileSync(path.join(ROOT, 'agsc.config.json'), 'utf8')).site || {}).base || '').replace(/\/?$/, '/');
  const readRoute = r => fs.readFileSync(path.join(WWW, r.replace(/^\//, '')), 'utf8');
  let recs = [];
  try { recs = chunkAnchors.records(readRoute('/chunks.jsonl'), readRoute); } catch (e) { fails.push(`chunks: /chunks.jsonl cannot be read: ${e.message}`); }
  const pageOf = iri => {
    if (typeof iri !== 'string' || !iri.startsWith(SITE_BASE)) return null;
    const f = path.join(WWW, iri.slice(SITE_BASE.length), 'index.html');
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  const r = chunkAnchors.check(recs, pageOf);
  for (const f of r.failures) fails.push(`chunks: ${f}`);
  ok(recs.length > 0, 'chunks: /chunks.jsonl carries no chunk');
  chunkTotal = recs.length; chunkAnchorCount = r.anchors;
}

// (5) machine files
for (const f of files) {
  const r = rel(f), b = fs.readFileSync(f);
  // The one binary file: the touch icon, copied from assets/ as it is (scripts/check-content.js checks its size).
  if (r === 'apple-touch-icon.png') { ok(b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), `${r}: not a PNG`); continue; }
  // The preview card of a shared link (section 5b checks its size), copied from assets/ as it is.
  if (r === 'assets/og-card.png') { ok(b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), `${r}: not a PNG`); continue; }
  // The query page's engine: one release of Oxigraph compiled to WebAssembly, the engine's bytes
  // (AGSC-06-39), with its licence texts; third-party files, published as they are.
  if (/^query\/vendor\//.test(r)) { if (r.endsWith('.wasm')) ok(b.subarray(0, 4).equals(Buffer.from('0061736d', 'hex')), `${r}: not a WebAssembly module`); continue; }
  // The pictures of the WebAIAssist page (scripts/build.js, WEBAIASSIST_SHOTS): PNG, each under 150 KB.
  if (/^webaiassist\/img\/[a-z-]+\.png$/.test(r)) { ok(b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && b.length <= 150 * 1000, `${r}: not a PNG, or over 150 KB`); continue; }
  if (/\.(png|jpe?g|gif|webp|ico|woff2?)$/.test(r)) { fails.push(`${r}: binary asset not expected in site v0`); continue; }
  const s = b.toString('utf8');
  if (!Buffer.from(s, 'utf8').equals(b)) { fails.push(`${r}: not UTF-8`); continue; }
  if (s.normalize('NFC') !== s) fails.push(`${r}: not NFC (AGSC-E604)`);
  if (s.includes('\r') || !s.endsWith('\n') || s.endsWith('\n\n')) fails.push(`${r}: LF only, exactly one trailing LF`);
  if (/\.(json|jsonld)$/.test(r) || r === '.well-known/knowledge-linkset') { try { JSON.parse(s); } catch (e) { fails.push(`${r}: invalid JSON: ${e.message}`); } }
  // (4a) for the machine files too — an item's `sources[].resource` in the graph, a machine
  // view, the search index — a rule link names the page that carries the rule.
  if (!r.endsWith('.html')) for (const m of s.matchAll(/(?:https:\/\/agenticsystemcore\.com)?\/specs\/([a-z0-9/-]+\/)#(AGSC-(?:\d{2}-\d{2,3}[a-z]?|E\d{3}))\b/g)) {
    const want = RULE_PAGE.get(m[2]);
    if (!want) fails.push(`${r}: links ${m[2]}, which no specification page anchors`);
    else if (want !== targetFile(`/specs/${m[1]}`)) fails.push(`${r}: rule link lands on the wrong page: ${m[0]} — ${m[2]} is on ${routeOf(want)} (AGSC-06-21 parts)`);
  }
  // The tagged requirements document names two forbidden framings in order to forbid them (NFR-12); that one quoted sentence is allowed.
  // the folder beside a Harness, the "companion directory" of AGSC-07-25 (`<harness>.companion`), as the guides and scenarios quote it
  const t = ['<code>.companion</code>', '/*.companion)', '`<dir>.companion/', 'companion director', 'no Web4/crypto framing, book or &quot;companion&quot; strings', 'no Web4/crypto framing, book or \\"companion\\" strings', 'with no reading order imposed', 'no &quot;start here&quot; link and no imposed reading order', 'no \\"start here\\" link and no imposed reading order'].reduce((x, q) => x.split(q).join(''), s);
  if (!r.startsWith('specs/') && r !== 'assets/search-site.json' && new RegExp(['wiley', 'companion', 'chapter \\d', 'reading order', 'discovery' + '-product', '05-' + 'WILEY'].join('|'), 'i').test(t)) fails.push(`${r}: forbidden string (AGSC-06-03 / private record)`);
  if (/\bWeb4\b|W3C (?:standard|Recommendation) for AgenticSystemCore/i.test(t)) fails.push(`${r}: forbidden claim`);
  // desk/runtime/ is third-party code republished byte for byte (checked below); its bundle names its own
  // libraries' authors.
  if (!r.startsWith('desk/runtime/') && leaksOperatorAddress(s)) fails.push(`${r}: the operator's e-mail address is published`);
}
// The Brief Desk's runtime is the agent-web repository's, republished unchanged: every built file under
// /desk/runtime/ equals the repository's desk/runtime/, and none is missing.
{
  const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name), out) : out.push(path.join(d, e.name)); return out; };
  const src = path.join(ROOT, 'desk', 'runtime');
  if (exists(src)) for (const f of walk(src)) {
    const built = path.join(WWW, 'desk', 'runtime', path.relative(src, f));
    ok(exists(built) && fs.readFileSync(built).equals(fs.readFileSync(f)), `desk/runtime/${path.relative(src, f)}: the built copy differs from the repository's`);
  }
}
// AGSC-06-21: ≤1 MB per index document (decimal), sharded above 500 items.
const searchJson = path.join(WWW, 'search.json');
ok(exists(searchJson) && fs.statSync(searchJson).size <= 1000 * 1000, 'search.json missing or over the 1 MB index-document budget (AGSC-06-21)');
const headers = exists(path.join(WWW, '_headers')) ? fs.readFileSync(path.join(WWW, '_headers'), 'utf8') : '';
for (const need of [
  '/pages/*.md\n  Content-Type: text/markdown; charset=utf-8; variant=GFM',
  '/pages/*.jsonld\n  Content-Type: application/ld+json; charset=utf-8',
  '/chunks.jsonl\n  Content-Type: application/jsonl; charset=utf-8',
  '/ledger.jsonl\n  Content-Type: application/jsonl\n  Cache-Control: no-cache',
  '/ns/*.ttl\n  Content-Type: text/turtle; charset=utf-8',
  '/ns/*.jsonld\n  Content-Type: application/ld+json; charset=utf-8',
  '/ns/*.rdf\n  Content-Type: application/rdf+xml; charset=utf-8',
  '/ns/*.nt\n  Content-Type: application/n-triples; charset=utf-8',
  '/ns/schema/*.json\n  Content-Type: application/json; charset=utf-8',
  '/llms.txt\n  Content-Type: text/plain; charset=utf-8',
  '/llms-full.txt\n  Content-Type: text/plain; charset=utf-8',
  '/graph.nq\n  Content-Type: application/n-quads; charset=utf-8',
  '/graph.ttl\n  Content-Type: text/turtle; charset=utf-8',
  '/now.md\n  Content-Type: text/markdown; charset=utf-8; variant=GFM\n  Cache-Control: no-cache',
  '/skills/*.md\n  Content-Type: text/markdown; charset=utf-8; variant=GFM',
  '/chunks-index.toon\n  Content-Type: text/toon; charset=utf-8',
  '/exports/llms-ctx.txt\n  Content-Type: text/plain; charset=utf-8',
  '/agent-skill/agentic-system-core/SKILL.md\n  Content-Type: text/markdown; charset=utf-8; variant=GFM',
  'Content-Type: application/linkset+json; profile="https://w3id.org/agentic-system-core/profile/agentic-knowledge"',
  'Link: <https://w3id.org/agentic-system-core/profile/agentic-knowledge>; rel="profile"',
  "Content-Security-Policy: default-src 'none'; script-src 'self'",
  'Access-Control-Allow-Origin: *', 'Access-Control-Expose-Headers: Link, ETag, Content-Type',
  'Link: </.well-known/knowledge-linkset>; rel="describedby"; type="application/linkset+json"',
]) ok(headers.includes(need), `_headers lacks: ${need} (AGSC-06-17, AGSC-11-03, AGSC-11-05)`);
// The FAIR Signposting links of the home page (AGSC-06-40), in the one `Link` field of `/`: each
// relation is present, and each target on this node is a file the build wrote.
{
  const field = (headers.split(/\n\n+/).find(b => b.split('\n')[0] === '/') || '').split('\n').find(l => l.trim().startsWith('Link: ')) || '';
  const links = [...field.matchAll(/<([^>]+)>; rel="([^"]+)"/g)].map(m => ({ href: m[1], rel: m[2] }));
  for (const [rel, n] of [['describedby', 2], ['cite-as', 1], ['type', 2], ['item', 3], ['license', 1], ['linkset', 1]]) {
    ok(links.filter(l => l.rel === rel).length === n, `_headers: the Link field of / carries ${links.filter(l => l.rel === rel).length} rel="${rel}" link(s), expected ${n} (AGSC-06-40)`);
  }
  for (const l of links.filter(l => l.href.startsWith('/'))) ok(fs.existsSync(path.join(WWW, l.href)), `_headers: the Link field of / names ${l.href}, which the build did not write (AGSC-06-40)`);
}
ok(!/Access-Control-Allow-Credentials/i.test(headers), '_headers must not allow credentials (AGSC-11-03)');
// One block per address: Cloudflare Pages keeps only the later of two blocks for the same
// address, so a repeated address silently drops headers (it once dropped AGSC-11-03's).
const headerBlocks = new Map();
for (const block of headers.split(/\n\n+/)) {
  const lines = block.split('\n').filter(l => l && !l.startsWith('#'));
  if (!lines.length) continue;
  if (headerBlocks.has(lines[0])) fails.push(`_headers: the address ${lines[0]} has two blocks; the host keeps only the later one`);
  headerBlocks.set(lines[0], lines.slice(1).map(l => l.trim()));
}
// One line per header name in a block: the host joins a repeated header's values with a comma,
// and a browser refuses "Access-Control-Allow-Origin: *, *" (AGSC-11-03).
for (const [route, lines] of headerBlocks) {
  const names = lines.map(l => l.split(':')[0].toLowerCase());
  ok(new Set(names).size === names.length, `_headers: ${route} names a header twice (the host joins the values with a comma)`);
}
for (const route of ['/.well-known/knowledge-linkset', '/graph.jsonld', '/graph.nq', '/graph.ttl', '/llms.txt', '/llms-full.txt', '/search.json', '/chunks.jsonl', '/ledger.jsonl', '/now.md', '/chunks-index.toon', '/exports/llms-ctx.txt']) {
  const lines = headerBlocks.get(route) || [];
  ok(lines.includes('Access-Control-Expose-Headers: Link, ETag, Content-Type') && lines.includes('Access-Control-Allow-Origin: *'), `_headers: ${route} lacks the cross-origin headers in its own block (AGSC-11-03)`);
}
// AGSC-06-06 (1.1.0 amendment): every file under a version directory /ns/<x.y.z>/ is served
// immutable; the pre-release copy /ns/1.0.0-draft.1/ is not a version directory and gets nothing.
for (const v of fs.readdirSync(path.join(WWW, 'ns'), { withFileTypes: true }).filter(e => e.isDirectory() && /^\d+\.\d+\.\d+$/.test(e.name)).map(e => e.name)) {
  ok((headerBlocks.get(`/ns/${v}/*`) || []).includes('Cache-Control: public, max-age=31536000, immutable'), `_headers: /ns/${v}/* lacks Cache-Control: public, max-age=31536000, immutable (AGSC-06-06)`);
}
ok(![...headerBlocks].some(([route, lines]) => !/^\/ns\/\d+\.\d+\.\d+\/\*$/.test(route) && lines.some(l => /immutable/.test(l))), '_headers: only a version directory /ns/<x.y.z>/* is immutable (AGSC-06-06)');
// Every instant of the derived ledger has the form of AGSC-04-10 (a wrong call of the engine's
// derive() once wrote `0NaN-NaN-NaNTNaN:NaN:NaNZ` and every other check still passed).
const ledgerLines = exists(path.join(WWW, 'ledger.jsonl')) ? fs.readFileSync(path.join(WWW, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean) : [];
ok(ledgerLines.length > 0, '/ledger.jsonl is missing or empty (AGSC-06-08)');
for (const line of ledgerLines) {
  const ts = JSON.parse(line).ts;
  ok(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(ts) && !Number.isNaN(Date.parse(ts)), `/ledger.jsonl: ts ${ts} is not an AGSC-04-10 instant`);
}
// A pattern that also matches a page would give that page a machine content type (it once served /exports/ as text).
for (const route of headerBlocks.keys()) if (/\/\*$/.test(route) && route !== '/*' && (headerBlocks.get(route) || []).some(l => /^Content-Type:/.test(l))) fails.push(`_headers: ${route} sets a Content-Type on a pattern that also matches the folder's index page`);
const redirects = exists(path.join(WWW, '_redirects')) ? fs.readFileSync(path.join(WWW, '_redirects'), 'utf8') : '';
ok(/^\/\.well-known\/agentic-knowledge \/\.well-known\/knowledge-linkset 301$/m.test(redirects), '_redirects lacks the 0.0.x alias (AGSC-06-17)');
ok(/^\/ns\/schema\/ \/ns\/ 301$/m.test(redirects), '_redirects lacks /ns/schema/ -> /ns/ (the schema folder has no page)');
// Every agent network the site publishes: its address is named in public texts, so it must lead
// somewhere. The address itself is a name with no file; _redirects sends it to the network's page.
for (const manifestFile of ['desk/agent-manifest.json']) {
  if (!exists(path.join(WWW, manifestFile))) continue;
  const folder = path.posix.dirname(manifestFile);
  for (const network of JSON.parse(fs.readFileSync(path.join(WWW, manifestFile), 'utf8')).networks || []) {
    const address = `/${folder}/${network.name}`;
    ok(!fs.existsSync(path.join(WWW, folder, network.name)), `${address} is a file or a folder; the network's address must stay a name`);
    for (const from of [address, `${address}/`]) {
      ok(redirects.split('\n').includes(`${from} /${folder}/ 302`), `_redirects lacks ${from} -> /${folder}/ (the network's address answers 404 without it)`);
    }
  }
}
// One author, one identity: the home page and the About page name the id that andreibesleaga.com publishes for the person.
for (const page of ['index.html', 'about/index.html']) {
  const html = exists(path.join(WWW, page)) ? fs.readFileSync(path.join(WWW, page), 'utf8') : '';
  ok(html.includes('"@id":"https://andreibesleaga.com/#person","@type":"Person"'), `${page}: the schema.org Person lacks "@id": "https://andreibesleaga.com/#person"`);
}
const sitemap = exists(path.join(WWW, 'sitemap.xml')) ? fs.readFileSync(path.join(WWW, 'sitemap.xml'), 'utf8') : '';
const locs = [...sitemap.matchAll(/<loc>https:\/\/agenticsystemcore\.com(\/[^<]*)<\/loc>/g)].map(m => m[1]);
ok(locs.length > 0 && locs.join('\n') === [...locs].sort().join('\n'), 'sitemap empty or not ordered by URL (AGSC-06-19)');
for (const l of locs) ok(targetFile(l), `sitemap URL has no page: ${l}`);
// (5a) the graph explorer (the front page's picture and /graph/). Its two drawing libraries are
// third-party code vendored byte for byte: each file, and its licence text, must have the SHA-256
// recorded here, in the repository and in the built output, and assets/vendor/ holds nothing else.
// Its pages carry exactly the explorer's scripts with their SRI hashes, its own code names no host
// it could load from, and its two addresses carry exactly the policy below while every other
// address keeps the site-wide one.
{
  const crypto = require('crypto');
  const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
  const sri = b => `sha384-${crypto.createHash('sha384').update(b).digest('base64')}`;
  const VENDORED = {
    'assets/vendor/force-graph-1.52.0.min.js': 'f59db59ba92ff5a76ed93d7a4d77a703b176260e5d9cd29f4f8eb4f6c369a629', // force-graph 1.52.0, MIT, from unpkg
    'assets/vendor/force-graph-1.52.0.LICENSE.txt': '5b6dc9ce44c7b73620b191c567339212bd00537af46fdedaf98304c34214cc9c',
    'assets/vendor/3d-force-graph-1.80.1.min.js': '13088340aad408156064fd120c3bc3a47c93a3cc45b8f132d6284b20e2223be9', // 3d-force-graph 1.80.1, MIT, from unpkg
    'assets/vendor/3d-force-graph-1.80.1.LICENSE.txt': '7262e566e874d1ce8cfadace01d4f635f8d704b6bdf7b4345cc028e5faeafded',
  };
  const held = fs.existsSync(path.join(ROOT, 'assets', 'vendor')) ? fs.readdirSync(path.join(ROOT, 'assets', 'vendor')).sort() : [];
  ok(held.join(', ') === Object.keys(VENDORED).map(f => path.basename(f)).sort().join(', '), `assets/vendor/ must hold exactly ${Object.keys(VENDORED).map(f => path.basename(f)).join(', ')}; it holds ${held.join(', ') || 'nothing'}`);
  for (const [f, want] of Object.entries(VENDORED)) {
    const src = path.join(ROOT, f), out = path.join(WWW, f);
    ok(exists(src) && sha256(fs.readFileSync(src)) === want, `${f} is not the vendored file: its SHA-256 is not ${want}`);
    ok(exists(out) && sha256(fs.readFileSync(out)) === want, `/${f} is missing from the output or differs from the vendored file`);
  }
  const OWN = ['assets/graph-data.js', 'assets/graph-explorer.js', 'assets/graph-explorer.css'];
  for (const f of OWN) ok(exists(path.join(ROOT, f)) && exists(path.join(WWW, f)) && fs.readFileSync(path.join(ROOT, f)).equals(fs.readFileSync(path.join(WWW, f))), `/${f} is missing from the output or differs from assets/${path.basename(f)}`);
  // The explorer's own code names hosts only as vocabulary identifiers, compared as strings and never fetched.
  const IDENTIFIER_HOSTS = new Set(['w3id.org', 'schema.org', 'www.w3.org', 'purl.org']);
  for (const f of OWN) if (exists(path.join(ROOT, f))) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\b(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) ok(IDENTIFIER_HOSTS.has(m[1].toLowerCase()), `${f} names the host ${m[1]}: the explorer reads only the node it is given and the peers that node declares`);
  // The scripts of the two pages: the explorer's three, each with the SRI hash of the file served.
  const tag = f => (exists(path.join(WWW, f)) ? `<script src="/${f}" integrity="${sri(fs.readFileSync(path.join(WWW, f)))}" defer>` : null);
  const GX_TAGS = ['assets/graph-data.js', 'assets/graph-explorer.js', 'assets/vendor/force-graph-1.52.0.min.js'].map(tag);
  const threeSri = exists(path.join(WWW, 'assets/vendor/3d-force-graph-1.80.1.min.js')) ? sri(fs.readFileSync(path.join(WWW, 'assets/vendor/3d-force-graph-1.80.1.min.js'))) : null;
  for (const page of files.filter(f => f.endsWith('.html'))) {
    const h = fs.readFileSync(page, 'utf8'), r = rel(page);
    const explorer = r === 'index.html' || r === 'graph/index.html';
    const gx = [...h.matchAll(/<script src="\/assets\/(?:graph-|vendor\/)[^>]*>/g)].map(m => m[0]);
    if (!explorer) { ok(gx.length === 0 && !h.includes('class="gx '), `${r}: carries the graph explorer, which only / and /graph/ may`); continue; }
    ok(gx.join('\n') === GX_TAGS.join('\n'), `${r}: the graph explorer's scripts are not exactly ${GX_TAGS.join(' ')} (in that order, each with the SRI hash of the file served)`);
    ok(h.includes('<link rel="stylesheet" href="/assets/graph-explorer.css">'), `${r}: does not load /assets/graph-explorer.css`);
    ok(threeSri && h.includes(` data-gx-3d="/assets/vendor/3d-force-graph-1.80.1.min.js" data-gx-3d-integrity="${threeSri}"`), `${r}: does not hand the page script the 3D library's address and SRI hash`);
  }
  const home = exists(path.join(WWW, 'index.html')) ? fs.readFileSync(path.join(WWW, 'index.html'), 'utf8') : '';
  ok(/<p class="lead">[^<]*(?:<[^/][^>]*>[^<]*<\/[a-z]+>[^<]*)*<\/p>\n<figure class="gx gx-embed" data-gx="embed"/.test(home) && home.includes('<a href="/graph/">Open the explorer</a>'), 'the front page does not carry the graph picture right below its lead paragraph, with the link "Open the explorer" to /graph/');
  ok(locs.includes('/graph/'), 'the sitemap does not list /graph/');
  // The Content-Security-Policy: site-wide on `/*`; replaced (detached, then set) on `/` and on
  // `/graph/`, where only connect-src differs, and on `/query/*`, where only script-src differs.
  const CSP_BASE = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
  const linkset = JSON.parse(fs.readFileSync(path.join(WWW, '.well-known', 'knowledge-linkset'), 'utf8'));
  const peerOrigins = [...new Set(((linkset.linkset || [])[0]['https://w3id.org/agentic-system-core/rel#peer'] || []).map(l => new URL(l.href).origin))].sort();
  const want = new Map([['/*', [`Content-Security-Policy: ${CSP_BASE}`]], ['/graph/', ['! Content-Security-Policy', `Content-Security-Policy: ${CSP_BASE.replace("connect-src 'self'", "connect-src 'self' https:")}`]]]);
  // AGSC-06-39, AGSC-06-17: the query page runs its engine as WebAssembly, so its address and its
  // files (one block, `/query/*`, whose splat also matches `/query/` itself) add 'wasm-unsafe-eval'
  // to script-src and to nothing else.
  want.set('/query/*', ['! Content-Security-Policy', `Content-Security-Policy: ${CSP_BASE.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")}`]);
  // The Brief Desk (desk/README.md): its page admits the runtime's inline styles, any https model
  // provider the visitor picks, the peers' bridge pages in a frame and the runtime's sandbox worker; its
  // bridge page, which other sites frame, keeps scripts and requests on this origin; the sandbox worker
  // runs only the blob it is given and reaches nothing.
  {
    const deskPeers = JSON.parse(fs.readFileSync(path.join(ROOT, 'desk', 'agent-manifest.json'), 'utf8')).allowed_peers.slice().sort();
    want.set('/desk/', ['! Content-Security-Policy', `Content-Security-Policy: ${CSP_BASE.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'").replace("connect-src 'self'", "connect-src 'self' https:")}; frame-src ${deskPeers.join(' ')}; worker-src 'self' blob:`]);
    want.set('/desk/bridge/*', ['! Content-Security-Policy', "Content-Security-Policy: default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'"]);
    want.set('/desk/runtime/sandbox-worker.js', ['! Content-Security-Policy', "Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'"]);
  }
  if (peerOrigins.length) want.set('/', ['! Content-Security-Policy', `Content-Security-Policy: ${CSP_BASE.replace("connect-src 'self'", `connect-src ${["'self'", ...peerOrigins].join(' ')}`)}`]);
  for (const [route, lines] of headerBlocks) {
    const csp = lines.filter(l => /^(?:! )?Content-Security-Policy\b/.test(l));
    const expected = want.get(route) || [];
    ok(csp.join('\n') === expected.join('\n'), `_headers: the Content-Security-Policy of ${route} is ${csp.length ? csp.join(' / ') : 'not set'}; it must be ${expected.length ? expected.join(' / ') : 'left to the site-wide block'}`);
  }
  for (const route of want.keys()) ok(headerBlocks.has(route), `_headers: no block for ${route}`);
  ok([...headerBlocks.keys()].indexOf('/*') === 0, '_headers: the site-wide block /* must come first, so the blocks that replace its policy apply after it');
}
// The site's own stylesheet over the engine theme: published as it is in the repository.
ok(exists(path.join(ROOT, 'assets', 'layout.css')) && exists(path.join(WWW, 'assets', 'layout.css')) && fs.readFileSync(path.join(ROOT, 'assets', 'layout.css')).equals(fs.readFileSync(path.join(WWW, 'assets', 'layout.css'))), '/assets/layout.css is missing from the output or differs from assets/layout.css');
for (const need of ['.well-known/knowledge-linkset', '.well-known/security.txt', '.well-known/tdmrep.json', 'graph.jsonld', 'llms.txt', 'llms-full.txt', 'search.json', 'assets/search-site.json', 'assets/search.js', 'robots.txt', '404.html', 'ns/context.jsonld', 'ns/agsc.ttl', 'specs/agentic-knowledge/index.html', 'specs/mcp/index.html', 'legal/index.html', 'docs/index.html', 'docs/introduction/index.html', 'docs/modes/index.html', 'docs/requirements/index.html', 'docs/standards/index.html', 'docs/compliance/index.html', 'docs/status/index.html', 'search/index.html',
  // AGSC-06-01/06-02/09-16: the page-tool route family.
  'compose/index.html', 'compose/agsc-core.js', 'compose/agsc-page-tools.js', 'compose/agsc-compose.js', 'compose/webmcp.js',
  // the surfaces the engine now builds for this node.
  'chunks.jsonl', 'graph.nq', 'graph.ttl', 'now.md', 'now/index.html', 'skills/index.json', 'skills/index.html',
  'tags/index.html', 'tags/vocabulary/index.html', 'exports/index.html',
  'exports/llms-ctx.txt',
  // the views of 1.1 (section 5b): the chunk index, the query page and its files, the explorer's files
  'chunks-index.toon', 'query/index.html', 'query/agsc-query.js', 'query/agsc-query-worker.js', 'query/agsc-query.css',
  'query/vendor/oxigraph-0.5.13/web.js', 'query/vendor/oxigraph-0.5.13/web_bg.wasm', 'query/vendor/oxigraph-0.5.13/LICENSE-APACHE.txt',
  'query/vendor/oxigraph-0.5.13/LICENSE-MIT.txt', 'query/vendor/oxigraph-0.5.13/THIRD-PARTY.txt',
  'clusters/agsc-explorer.js', 'clusters/agsc-explorer.css', 'assets/og-card.png',
  // the agent skill and its guide page
  'agent-skill/agentic-system-core/SKILL.md', 'docs/agent-skill/index.html'])
  ok(exists(path.join(WWW, need)), `missing route: /${need}`);
// The scenarios (AGSC-06-21): /docs/scenarios/ carries the coverage table and one link per feature
// file of the engine, and each feature file is a page of its own, /docs/scenarios/<file stem>/, so
// that no page grows past the budget as scenarios are added.
{
  const index = path.join(WWW, 'docs/scenarios/index.html');
  const indexHtml = exists(index) ? fs.readFileSync(index, 'utf8') : '';
  for (const f of engineList('features').filter(x => x.endsWith('.feature'))) {
    const stem = f.slice(0, -'.feature'.length), page = path.join(WWW, 'docs/scenarios', stem, 'index.html');
    ok(exists(page), `missing route: /docs/scenarios/${stem}/ (the page of features/${f})`);
    ok(indexHtml.includes(`href="/docs/scenarios/${stem}/"`), `/docs/scenarios/ does not link to /docs/scenarios/${stem}/`);
    if (exists(page)) ok((fs.readFileSync(page, 'utf8').match(/<pre tabindex="0" class="feature" data-lang="gherkin">/g) || []).length === 1, `/docs/scenarios/${stem}/ must carry exactly one feature file`);
  }
  ok(!indexHtml.includes('class="feature"'), '/docs/scenarios/ must link to the feature files, not carry them');
}
// (7) the page tools: their inputs, their declaration, and the tools themselves RUN.
{
  const index = exists(searchJson) ? JSON.parse(fs.readFileSync(searchJson, 'utf8')) : { docs: [] };
  ok(Array.isArray(index.docs) && index.docs.length > 0 && index.terms && typeof index.terms === 'object',
    'search.json is not the engine-shaped index {docs, terms} the page tools read (AGSC-06-16)');
  for (const d of index.docs || []) {
    ok(exists(path.join(WWW, 'pages', `${d.slug}.md`)), `missing route: /pages/${d.slug}.md (AGSC-06-02)`);
    ok(exists(path.join(WWW, 'pages', `${d.slug}.jsonld`)), `missing route: /pages/${d.slug}.jsonld (AGSC-06-02)`);
  }
  for (const f of files.filter(x => /^pages\//.test(rel(x)) && x.endsWith('.md'))) {
    ok(fs.readFileSync(f, 'utf8').startsWith('---\n'), `${rel(f)}: the Markdown machine view must begin with the frontmatter block (AGSC-05-07)`);
  }
  // AGSC-11-16/11-19: /compose/ is emitted, so the `webmcp` surface must be DECLARED.
  const linkset = JSON.parse(fs.readFileSync(path.join(WWW, '.well-known', 'knowledge-linkset'), 'utf8'));
  const surfaces = (linkset.linkset || [])[0]['https://w3id.org/agentic-system-core/rel#surface'] || [];
  const webmcp = surfaces.find(x => (x['agsc-surface'] || [])[0] === 'webmcp');
  ok(webmcp !== undefined, 'the discovery document declares no `webmcp` surface although /compose/ is emitted (AGSC-11-19)');
  if (webmcp) {
    ok((webmcp['agsc-access'] || [])[0] === 'consent', 'the `webmcp` surface must declare the access class `consent` (AGSC-11-16)');
    ok(/^\d{4}-\d{2}-\d{2}$/.test((webmcp['agsc-surface-version'] || [])[0] || ''), 'the `webmcp` surface must declare the Draft Community Group Report date it targets (AGSC-11-16)');
    ok(String(webmcp.href).endsWith('/compose/'), `the webmcp surface points at ${webmcp.href}`);
  }
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'page-tools-check.js'), '--out', WWW], { encoding: 'utf8' });
  ok(r.status === 0, `page-tools-check failed:\n${r.stdout}${r.stderr}`);
}

// (5b) the views of specification 1.1 the engine builds for this node, in this site's page shell.
// The query page (AGSC-06-39): the editor starts hidden and only its script shows it, a sentence says
// where the same answers come from without the script, the ten questions of the graph are offered as
// examples, and the page loads its own stylesheet and script. The graph explorer of /clusters/
// (AGSC-06-38) beside the clusters list, with a link to this site's own /graph/ explorer. Every page
// with an address of its own names the preview card for a shared link (Open Graph, ogp.me), and the
// search page lists every page for a reader without script.
{
  const page = r => (exists(path.join(WWW, r)) ? fs.readFileSync(path.join(WWW, r), 'utf8') : '');
  const query = page('query/index.html');
  ok(/<section id="query" class="query"[^>]*\shidden>/.test(query), '/query/: no editor section that starts hidden (AGSC-06-39 (a))');
  ok(query.includes('<p id="query-noscript">'), '/query/: no sentence for a reader without script (AGSC-06-39 (a))');
  const examples = [...query.matchAll(/data-example="example-(\d+)-query"/g)].map(m => Number(m[1]));
  ok(examples.join(',') === '1,2,3,4,5,6,7,8,9,10', `/query/: the examples are ${examples.join(',') || 'none'}, not the ten questions of the graph (AGSC-06-39 (b), AGSC-05-34)`);
  ok(query.includes('<section id="vocabulary"'), '/query/: no vocabulary explorer (AGSC-06-39 (f))');
  ok(query.includes('<link rel="stylesheet" href="/query/agsc-query.css">') && query.includes('<script src="/query/agsc-query.js" defer></script>'), '/query/: does not load /query/agsc-query.css and /query/agsc-query.js');
  ok(locs.includes('/query/'), 'the sitemap does not list /query/');
  const linkers = files.filter(f => f.endsWith('.html') && rel(f) !== 'query/index.html' && fs.readFileSync(f, 'utf8').includes('href="/query/"'));
  ok(linkers.length > 0, 'no page of the site links /query/');
  const clusters = page('clusters/index.html');
  ok(/<section id="explorer" class="explorer"[^>]*\shidden>/.test(clusters), '/clusters/: no graph explorer section (AGSC-06-38)');
  ok(clusters.includes('<link rel="stylesheet" href="/clusters/agsc-explorer.css">') && clusters.includes('<script src="/clusters/agsc-explorer.js" defer></script>'), '/clusters/: does not load /clusters/agsc-explorer.css and /clusters/agsc-explorer.js');
  ok(clusters.includes('href="/graph/"'), '/clusters/: does not link this site\'s own explorer, /graph/');
  // The preview card: a 1200 × 630 PNG, named with its text alternative on every page with a canonical address.
  const card = exists(path.join(WWW, 'assets', 'og-card.png')) ? fs.readFileSync(path.join(WWW, 'assets', 'og-card.png')) : Buffer.alloc(0);
  ok(card.length > 24 && card.readUInt32BE(16) === 1200 && card.readUInt32BE(20) === 630, `/assets/og-card.png is missing or not 1200 × 630`);
  ok(exists(path.join(ROOT, 'assets', 'og-card.png')) && card.equals(fs.readFileSync(path.join(ROOT, 'assets', 'og-card.png'))), '/assets/og-card.png differs from assets/og-card.png');
  for (const f of files.filter(x => x.endsWith('.html') && !rel(x).startsWith('boards/'))) {
    const h = fs.readFileSync(f, 'utf8'), r = rel(f);
    if (!/<link rel="canonical"/.test(h)) continue;
    ok(h.includes('<meta property="og:site_name" content="AgenticSystemCore">\n<meta property="og:image" content="https://agenticsystemcore.com/assets/og-card.png">\n<meta property="og:image:alt" content="')
      && h.includes('<meta name="twitter:card" content="summary_large_image">'), `${r}: does not name the preview card (og:site_name, og:image, og:image:alt, twitter:card)`);
  }
  const search = page('search/index.html');
  ok(/<div class="search" role="search" id="search-box" hidden>/.test(search) && search.includes('<section id="site-index"'), '/search/: the form must start hidden (only its script works it) and every page must be listed for a reader without script');
}

// (6) contrast (WCAG 2.2 SC 1.4.3: 4.5:1 for body text)
{
  const css = fs.readFileSync(path.join(ROOT, 'assets', 'site.css'), 'utf8');
  const tokens = block => Object.fromEntries([...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map(m => [m[1], m[2]]));
  const light = tokens(css.slice(css.indexOf(':root'), css.indexOf('}')));
  const darkStart = css.indexOf('prefers-color-scheme: dark');
  const dark = tokens(css.slice(darkStart, css.indexOf('}', css.indexOf(':root', darkStart))));
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [name, t] of [['light', light], ['dark', dark]])
    for (const [fg, bg] of [['fg', 'bg'], ['muted', 'bg'], ['link', 'bg'], ['accent', 'bg'], ['fg', 'code-bg'], ['link', 'code-bg'], ['fg', 'bg-alt'], ['muted', 'bg-alt'], ['link', 'bg-alt'], ['accent', 'bg-alt']]) {
      if (!t[fg] || !t[bg]) { fails.push(`contrast: token --${fg} or --${bg} missing in ${name} scheme`); continue; }
      const r = ratio(t[fg], t[bg]);
      ok(r >= 4.5, `contrast ${name} --${fg} on --${bg} is ${r.toFixed(2)}:1, below 4.5:1 (AGSC-06-20)`);
    }
}

// (8) the content gate: sentences and routes that must stay true for the version this site publishes.
for (const f of require('./check-content.js').check(WWW)) fails.push(`content: ${f}`);
// (9) the release gate, scripts/check-release.js: no page calls a final version a release candidate,
// the status page's checkable rows agree with the engine, and the releases feed /changelog.xml.
for (const f of require('./check-release.js').check(WWW, { engine: ENGINE, specTag: SPEC_TAG, specSource: SPEC_SOURCE })) fails.push(`release: ${f}`);

if (fails.length) { process.stderr.write(fails.map(f => `FAIL ${f}`).join('\n') + `\ncheck: ${fails.length} failure(s)\n`); process.exit(1); }
process.stdout.write(`check: pass — ${files.length} files, ${files.filter(f => f.endsWith('.html')).length} pages, reproducible, llms vectors, gen-ns --check on /ns/ (spec from ${SPEC_SOURCE === 'tag' ? `tag ${SPEC_TAG}` : 'the working tree'}), content, vocabulary copies ${[...Object.keys(FROZEN_NS), currentVocabulary].filter((v, i, a) => a.indexOf(v) === i).map(v => `/ns/${v}/`).join(' and ')}${Object.keys(FROZEN_NS).length ? ` (${Object.keys(FROZEN_NS).join(', ')} frozen by SHA-256)` : ''}, validate-wellknown levels 0 and 2 with every declared digest verified, links and fragments, ${chunkAnchorCount} chunk anchors on their headings (${chunkTotal} chunks, each on its item page), diagram geometry (${diagramArrows} arrows clear of every other box and label), ${activeAnchors} active rule anchors (${activeRules.size} in spec/) and ${retiredAnchors} reserved on ${specPageCount} specification pages with every rule link on its page, headers, contrast, content, release wording and the releases feed, public hygiene\n`);
