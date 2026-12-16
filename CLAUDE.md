# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Google Docs add-on (sidebar + settings UI + search) that inserts Bible quotes into the active document by querying the BibleGet I/O REST API. It is **pure Google Apps Script (V8)** — no build step and no package manager. Code is edited and deployed through the Apps Script editor (or `clasp`: each developer's `.clasp.json` is git-ignored, see `CONTRIBUTING.md`). `appsscript.json` is the manifest; `VERSION` (in `Code.gs`) is bumped manually for each release and sent to the server when a user is registered.

The other clients in the BibleGet ecosystem (WordPress plugin, MediaWiki extension) live in sibling repos under the parent workspace and re-implement the same citation grammar in PHP — see `../CLAUDE.md` and `../endpoint.wiki/` for the canonical data model.

## Architecture

### Server-side (`.gs`) ↔ client-side (`.html`) split

Apps Script enforces a strict boundary: `.gs` files run on Google's servers with full access to `DocumentApp`, `PropertiesService`, `UrlFetchApp`, etc.; `.html` files run in a sandboxed iframe in the user's browser. They communicate **only** through `google.script.run.withSuccessHandler(cb).<serverFnName>(args)`.

Server entry points called from the client (grep for `google.script.run` to map them):
- `insertQuote(request)` → `fetchData` (POSTs the references, as the user typed them, to `quote`), then `docInsert`. Returns the errors and notices to show, or `false` after alerting the user. One call, because Google takes about a second to start each one.
- `fetchSearchResults(request)` → searches one Bible version and opens the `SearchResults` modal. `mode: 'words'` GETs `search/keyword` (`match=exact` for an exact phrase) and sorts by `score`, as the API answers in Bible order; `mode: 'meaning'` GETs `search/hybrid`, like the website. It adds what v4 leaves out: `info.mode`, `info.exactmatch`, `info.keyword`, `info.version` and each row's `originalquery`.
- `setUserProperty` / `getUserProperties` / `setUserProperties` / `resetUserProperties` — UI persistence.
- `docInsert(json)` — the core mutation: inserts formatted Bible quotes at the cursor. `SearchResults.html` calls it directly.
- `refreshData()` — refreshes the cached Bible books and versions from the server, and reopens the UI.
- Helpers: `alertMe`, `sendMail`, `getLocalizedBookNames`, `getEffectiveUserEM`, and `consoleLog` / `docLog` for debugging.

A function whose name ends in `_` is private: `google.script.run` cannot call it. Keep everything that touches a credential private.

### File layout

| File | Role |
|---|---|
| `Api.gs` | The only place that talks to the API: `apiFetch_` (requests, errors, one retry after a 401), and the registration and storage of the user's installation token. |
| `Code.gs` | Lifecycle (`onInstall`/`onOpen`), menu construction, UI openers (`openMainSidebar`, `openSettings`, `openSearchResults`, …), user-properties plumbing, `insertQuote`/`fetchSearchResults`, and the entire document-injection pipeline (`docInsert` → `formatSections` → `createNewPar` / `appendInlineText_` / `setTextStyles`). |
| `Processing.gs` | The `hackRegex` Unicode-property-class shim, `toProperCase`, the metadata cache (`setScriptProps`, `ensureScriptProps`, `refreshData`) and the `Object.size` polyfill. |
| `internationalization.gs` | Defines `translatables`, `worldlanguages`, `langcodes` plus the lookup helpers `__(str,locale)`, `_l(str,locale)`, `_c(str)`. Also defines the templating helper `include(filename)`. **Add new UI strings here.** |
| `appsscript.json` | Manifest (`runtimeVersion: V8`, `exceptionLogging: STACKDRIVER`, timezone). |
| `tests/addon.test.mjs` | Node tests with stand-ins for the Apps Script services. `.claspignore` keeps them out of the Apps Script project. |
| `Sidebar.html` | Main UI: query input, version picker, search box, "Insert into document" button. |
| `Settings.html` | Modal dialog (3 tabs) for paragraph / book-chapter / verse-number / verse-text styling and layout prefs. |
| `SearchResults.html` | Modal dialog showing the verses a search found, with highlighting, a filter and two orders. |
| `Help.html` / `Feedback.html` / `Contribute.html` / `Paypal_*.html` | Help sidebar, feedback email modal, donation modal (per-language Paypal copy). |
| `Stylesheet.html` | Shared CSS, included via `<?!= include("Stylesheet") ?>` in `Sidebar.html`, `Settings.html` and `SearchResults.html`. |
| `FontListAutocomplete.html` / `FontListCombobox.html` | Font picker partials included into `Settings.html`. |
| `BibleIcon_32.html` / `DownloadIcon.html` / `EmailIcon.html` / `SearchIcon.html` | Inline icon snippets. `BibleIcon_32` is included directly in the markup, the others as `background-image: url(<?!= include('…') ?>)`. |

### HTML templating

Apps Script's `HtmlService.createTemplateFromFile(name).evaluate()` runs scriptlets in `.html` files server-side before the iframe is served. Three scriptlet forms appear throughout the UI files:
- `<? … ?>` — execute server-side, no output.
- `<?= expr ?>` — output, **HTML-escaped**.
- `<?!= expr ?>` — output **raw** (used for `include(...)` partials and for echoing constants like `<?!=VERSION?>`).

Inside `<? … ?>` blocks the UI freely calls server-side helpers (`getUserLocale()`, `ensureScriptProps()`, `getLocalizedBookNames()`, `__(...)`) and reads `PropertiesService` directly. Constants from `Code.gs` (e.g. `BGET.PREFERORIGIN.GREEK`, `VERSION`, `CURRENTSTATE`, `ADDONSTATE.DEVELOPMENT`) are also in scope at template-evaluation time — you'll see them used to inject defaults into client JS, e.g. `LayoutPrefs.PREFERORIGIN = (this.checked ? <?!=BGET.PREFERORIGIN.GREEK?> : <?!=BGET.PREFERORIGIN.HEBREW?>);`.

### State storage (PropertiesService)

Two stores, both keyed JSON-stringified:
- **User properties** (`PropertiesService.getUserProperties()`) — per-user style/layout preferences. Schema is the `DefaultUserProperties` object in `Code.gs` (groups: `ParagraphStyles`, `BookChapterStyles`, `VerseNumberStyles`, `VerseTextStyles`, `LayoutPrefs`, plus `RecentSelectedVersions`). `setDefaultUserProperties()` reconciles missing keys against defaults on every `onOpen`; legacy property names (e.g. `RientroSinistro`, `Interlinea`, `BookChapterAlignment`) trigger a wipe and re-seed. The `Installation` property (server address, install id, token, version) is here too: wipe preferences with `deleteUserPreferences_()`, never `deleteAllProperties()`, and never let `Installation` reach the UI, a log, an alert or a mail.
- **Script properties** (`PropertiesService.getScriptProperties()`), shared by all users and by all versions of the add-on — `CLIENT_KEY`, set by hand, and the server-fetched cache: `v4_biblebooks0`…`v4_biblebooks72` (one per Bible book), `v4_languages`, `v4_versions`, and `v4_metadatasource` (the server they came from). Always use `CACHEPREFIX` (`Processing.gs`) for these names: the ones without it belong to the published v3 add-on, and must not be overwritten. `ensureScriptProps()` fills the cache when it is missing or came from another server. Never delete all script properties: that loses the client key. With more than 50 properties the Project settings page is read-only, so change `CLIENT_KEY` from code (see `README.md`).

The `BGET.TYPECASTING` map (`Code.gs`) lists which keys are bools / floats / ints / strings / string-arrays. `getUserProperties(true)` uses it to coerce values back to their proper types after `JSON.parse`, since everything goes in as strings.

### API and credentials

All requests go to `ENDPOINTURL` (`Code.gs`): `https://query.bibleget.io/dev/` until v4 is released, then `https://query.bibleget.io/v4/`. The old `/v3/` is frozen.

- The **client key** (`CLIENT_KEY` script property, minted with the endpoint repo's `scripts/mint-client-key.php google-docs <version>`) only registers installations. It must come from the same server as `ENDPOINTURL`. Never commit it.
- One Google user is one **installation**. `getToken_` registers it on first use, under a user lock, and again when the token is refused or `VERSION` changes. Data requests send the token in `X-Api-Key`.

### Verse rows and formatting tags

`univbooknum` (1-based) indexes the localized book names; `booknum` is the edition's own order. `getVerseLabel_` gives the number to print (`verse_label`, or else `verse` + `verse_segment`). `LINETAGS` and `INLINETAGS` in `Code.gs` list every tag the API's text can have: add a new one there, and handle it in `formatSections` (line tags) or in `appendInlineText_` (inline tags: both its tag checks and its formatting).

### Auth-mode dance (`onOpen`)

Apps Script may invoke `onOpen` with `AuthMode.NONE` (no permissions yet, `PropertiesService` unavailable) or with `LIMITED`/`FULL`. `Code.gs` builds two different menus accordingly: when properties aren't accessible, Start and Settings wire to `*Deferred*` openers that re-attempt `setDefaultUserProperties()` before showing the UI. Preserve this branching when adding a menu item that needs the user's preferences.

### Citation grammar

Two notations are accepted (parsed by the server, not here):
- European: `Mt5,1-3.7-9;7,4-7;9,15;Mc3,5;Gv1,1;3,5-7` — `,` chapter:verse, `.` verse-then-verse, `-` range, `;` query separator.
- English: `Mt5:1-3,7-9;7:4-7;9:15;Mc3:5;Gv1:1;3:5-7` — `:` chapter:verse, `,` verse-then-verse.

The add-on sends references as typed and shows the server's errors. Don't add a local grammar. Any regex that needs `\p{L}` / `\p{M}` / `\p{L&}` is wrapped with `hackRegex(...)`.

## Working on this codebase

### No local toolchain — Apps Script editor or clasp

There is no `npm`, no `composer`, and no linter config. The only workflow, `.github/workflows/clasp-push.yml`, runs the tests and pushes `master` to Apps Script; it does not publish a release. `node --test` (Node 22+, nothing to install) runs the `.gs` files with stand-ins for Google's services; add a test for each change there. The `.html` files are not covered, and the stand-ins are not Google Docs, so also exercise a change inside an actual Doc (Apps Script editor or `clasp`). When changing anything non-trivial:

1. Set `CURRENTSTATE = ADDONSTATE.DEVELOPMENT` at `Code.gs` to enable `consoleLog` calls (which write to Stackdriver / "Executions" in the Apps Script editor). **Switch back to `PRODUCTION` before committing a release.**
2. Don't bump `VERSION` (`Code.gs`) except for a release: it is sent to the server at registration and shown in the sidebar header.
3. Use `docLog(str)` from `Code.gs` to dump intermediate state directly into the document when Stackdriver isn't enough.

### Releasing

Development happens on the `development` branch and is merged into `master` via PR (see git log: `Merge pull request #N from BibleGet-I-O/development`). To release: set `ENDPOINTURL`, replace `CLIENT_KEY` if the server changed, and bump `VERSION`. Each merged version has a corresponding `vNN` commit on master (`v48`, `v49`, `v50`, `v51`, …) matching the `VERSION` constant.

### Adding a translatable string

Add the key to `translatables` in `internationalization.gs`. The fallback chain is: requested locale → English (`"en"`) → the raw key. Language-name displays go in `worldlanguages` (`_l`); ISO code → English-language-name lookups go in `langcodes` (`_c`). On the server side use `let locale = getUserLocale();` (always wrap in try/catch — see existing call sites). In templates, `<?=__('My string',locale)?>`.

### Editing UI

- The same `BGET` enum (`Code.gs`) is the source of truth for layout/style constants. UI files emit its values via `<?!=BGET.X.Y?>` so client JS and stored prefs stay aligned — don't hard-code numeric values in HTML.
- `Sidebar.html`, `Settings.html` and `SearchResults.html` pull in `Stylesheet.html` via `include(...)`: CSS they share belongs there. `Help.html`, `Feedback.html` and `Contribute.html` don't include it.
- UI changes that touch user preferences must also be reflected in `DefaultUserProperties` and (if the type changes) in `BGET.TYPECASTING`. Stale legacy keys go in the cleanup list at `Code.gs` so existing users get their props reset cleanly.
