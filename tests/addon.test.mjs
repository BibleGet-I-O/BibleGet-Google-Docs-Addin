// Runs the add-on's .gs files in Node with stand-ins for the Apps Script services: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const root = new URL('../', import.meta.url);
const FILES = ['Api.gs', 'Code.gs', 'Processing.gs', 'internationalization.gs'];

class Store {
    constructor(data = {}) { this.data = { ...data }; }
    getProperty(key) { return this.data[key] ?? null; }
    getProperties() { return { ...this.data }; }
    getKeys() { return Object.keys(this.data); }
    setProperty(key, value) { this.data[key] = String(value); }
    setProperties(props) { for (const [k, v] of Object.entries(props)) { this.data[k] = String(v); } }
    deleteProperty(key) { delete this.data[key]; }
    deleteAllProperties() { this.data = {}; }
}

/** An add-on whose server answers with handler(url, options) => {code, body, headers}. */
export function addon(handler, { user = {}, script = { CLIENT_KEY: 'client-key' } } = {}) {
    const env = { calls: [], alerts: [], mails: [], user: new Store(user), script: new Store(script), paragraphs: [], dialogs: [] };
    const text = (par, content) => {
        const run = { text: content, style: {}, calls: 0 };
        par.runs.push(run);
        //setAttributes({FONT_SIZE: 10}) sets the same as setFontSize(10)
        const set = (name, value) => { run.style[name] = value; };
        const camel = (name) => name.toLowerCase().replace(/(?:^|_)(.)/g, (_, letter) => letter.toUpperCase());
        const ref = new Proxy({}, { get: (_, name) => (value) => {
            run.calls++;
            if (name === 'setAttributes') { for (const [k, v] of Object.entries(value)) { set(camel(k), v); } }
            else { set(String(name).slice(3), value); }
            return ref;
        } });
        return ref;
    };
    const paragraph = () => {
        const par = { runs: [], indent: 0, firstLine: 0 };
        return Object.assign(par, {
            appendText: (content) => text(par, content),
            setIndentStart: (value) => { par.indent = value; },
            setIndentFirstLine: (value) => { par.firstLine = value; },
            setAttributes: ({ INDENT_START, INDENT_FIRST_LINE, ...rest }) => {
                par.indent = INDENT_START ?? par.indent;
                par.firstLine = INDENT_FIRST_LINE ?? par.firstLine;
                par.attributes = rest;
            },
            ...Object.fromEntries(['setLineSpacing', 'setIndentEnd', 'setAlignment'].map((n) => [n, () => {}]))
        });
    };
    const names = new Proxy({}, { get: (_, name) => name });
    const output = { setWidth: () => output, setHeight: () => output, setSandboxMode: () => output, setTitle: () => output };
    const context = vm.createContext({
        console: { log() {}, error() {} },
        PropertiesService: { getUserProperties: () => env.user, getScriptProperties: () => env.script },
        LockService: { getUserLock: () => ({ tryLock: () => true, releaseLock() {} }) },
        Utilities: { getUuid: () => crypto.randomUUID() },
        Session: { getActiveUserLocale: () => 'en' },
        MailApp: { sendEmail: (mail) => env.mails.push(mail) },
        HtmlService: {
            SandboxMode: {},
            createTemplateFromFile: () => { const t = { evaluate: () => output }; env.dialogs.push(t); return t; }
        },
        DocumentApp: {
            Attribute: names, TextAlignment: names, HorizontalAlignment: names,
            getUi: () => ({ alert: (message) => env.alerts.push(message), showModalDialog() {}, showSidebar() {} }),
            getActiveDocument: () => ({
                getBody: () => ({ getChildIndex: () => 0, insertParagraph: () => { const p = paragraph(); env.paragraphs.push(p); return p; } }),
                getCursor: () => ({ getElement: () => ({ getType: () => 'PARAGRAPH' }) })
            })
        },
        UrlFetchApp: {
            fetch(url, options) {
                env.calls.push({ url, ...options });
                const { code = 200, body = {}, headers = {} } = handler(url, options);
                return { getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)), getHeaders: () => headers };
            }
        }
    });
    for (const file of FILES) { vm.runInContext(fs.readFileSync(new URL(file, root), 'utf8'), context, { filename: file }); }
    env.run = (code) => vm.runInContext(code, context);
    env.call = (name, ...args) => { context.__args = args; return vm.runInContext(`${name}(...__args)`, context); };
    env.base = env.run('ENDPOINTURL');
    env.version = env.run('String(VERSION)');
    return env;
}

const isRegistration = (url) => url.endsWith('/installations');
const quote = { results: [], errors: [], notices: [], info: {} };
/** A server that registers, issuing token-1, token-2, …, and gives data to the newest token only. */
function server(data = quote) {
    let issued = 0;
    const handler = (url, options) => {
        if (isRegistration(url)) { return { code: ++issued === 1 ? 201 : 200, body: { token: `token-${issued}` } }; }
        return options.headers['X-Api-Key'] === `token-${issued}` ? { body: data } : { code: 401, body: { detail: 'no' } };
    };
    return handler;
}
const stored = (env) => JSON.parse(env.user.getProperty('Installation'));
const ask = (env, query = 'Jn3,16') => env.call('fetchData', { query, version: 'NABRE', text_tradition: 'GREEK' });

test('the first request registers the user, and the next ones use the stored token', () => {
    const env = addon(server());
    assert.deepEqual({ ...ask(env) }.errors.length, 0);
    ask(env);
    assert.deepEqual(env.calls.map((c) => isRegistration(c.url)), [true, false, false]);
    assert.equal(env.calls[0].headers['X-Api-Key'], 'client-key');
    const body = JSON.parse(env.calls[0].payload);
    assert.match(body.install_id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(body.plugin_version, env.version);
    assert.equal(env.calls[2].headers['X-Api-Key'], 'token-1');
});

test('the reference is sent as the user wrote it', () => {
    const env = addon(server());
    ask(env, 'Sal 113B (115), 3; Jn 3:16');
    assert.equal(env.calls[1].url, env.base + 'quote');
    assert.deepEqual({ ...env.calls[1].payload }, { query: 'Sal 113B (115), 3; Jn 3:16', version: 'NABRE', return: 'json', text_tradition: 'GREEK' });
});

test('a refused token is replaced once, with the same install id', () => {
    const env = addon(server());
    ask(env);
    const before = stored(env);
    env.user.setProperty('Installation', JSON.stringify({ ...before, token: 'stale' }));
    assert.notEqual(ask(env), false);
    assert.equal(stored(env).installId, before.installId);
    assert.equal(stored(env).token, 'token-2');
});

test('a server that refuses every token does not cause a loop', () => {
    const env = addon((url) => (isRegistration(url) ? { code: 201, body: { token: crypto.randomUUID() } } : { code: 401 }));
    assert.equal(ask(env), false);
    assert.equal(env.calls.length, 4);
    assert.equal(env.alerts.length, 1);
});

test('a revoked installation registers again with a new install id', () => {
    const ids = [];
    const env = addon((url, options) => {
        if (!isRegistration(url)) { return { body: quote }; }
        ids.push(JSON.parse(options.payload).install_id);
        return ids.length === 1 ? { code: 403 } : { code: 201, body: { token: 'new' } };
    });
    assert.notEqual(ask(env), false);
    assert.notEqual(ids[0], ids[1]);
    assert.equal(stored(env).installId, ids[1]);
});

test('an installation on another server is not used', () => {
    const env = addon(server(), { user: { Installation: JSON.stringify({ base: 'https://elsewhere/', installId: 'x', token: 't', version: '51' }) } });
    ask(env);
    assert.ok(isRegistration(env.calls[0].url));
    assert.notEqual(stored(env).installId, 'x');
});

test('a new version registers again, and keeps the old token if it cannot', () => {
    const old = { installId: crypto.randomUUID(), token: 'old', version: '1' };
    const first = addon(server());
    first.user.setProperty('Installation', JSON.stringify({ ...old, base: first.base }));
    ask(first);
    assert.deepEqual([stored(first).version, stored(first).installId], [first.version, old.installId]);

    const second = addon((url) => (isRegistration(url) ? { code: 429 } : { body: quote }));
    second.user.setProperty('Installation', JSON.stringify({ ...old, base: second.base }));
    assert.notEqual(ask(second), false);
    assert.equal(second.calls[1].headers['X-Api-Key'], 'old');
});

test('failures tell the user what to do', () => {
    const answer = (reply) => { const env = addon((url) => (isRegistration(url) ? { code: 201, body: { token: 't' } } : reply)); assert.equal(ask(env), false); return env.alerts; };
    assert.deepEqual(answer({ code: 422, body: { detail: 'Mixed notations' } }), ['Mixed notations']);
    assert.match(answer({ code: 429, headers: { 'Retry-After': '90' } })[0], /2 minute/);
    assert.match(answer({ code: 500, body: '<html>' })[0], /response 500/);
    const noKey = addon(server(), { script: {} });
    assert.equal(ask(noKey), false);
    assert.equal(noKey.calls.length, 0);
    assert.match(noKey.alerts[0], /no client key/);
});

test('the token never reaches the UI, and survives a reset of the preferences', () => {
    const env = addon(server());
    env.call('setDefaultUserProperties');
    ask(env);
    assert.equal(JSON.stringify(env.call('getUserProperties', true)).includes('token-1'), false);
    assert.equal(JSON.stringify(env.call('getUserProperties')).includes('token-1'), false);
    assert.equal(env.call('getUserProperty', 'Installation'), null);
    env.call('setUserProperty', 'Bad', '{');
    env.call('getUserProperties', true); // mails its debug information
    assert.equal(env.mails.length, 1);
    assert.equal(JSON.stringify([env.mails, env.alerts]).includes('token-1'), false);
    env.call('resetUserProperties');
    assert.equal(env.user.getProperty('Bad'), null);
    assert.equal(stored(env).token, 'token-1');
    env.user.setProperty('Interlinea', '1'); // a preference of an old version: all are cleaned up
    env.call('setDefaultUserProperties');
    assert.equal(env.user.getProperty('Interlinea'), null);
    assert.equal(stored(env).token, 'token-1');
});

test('the metadata is cached, refreshed when the server changes, and leaves the client key', () => {
    const env = addon((url) => {
        if (isRegistration(url)) { return { code: 201, body: { token: 't' } }; }
        return { body: url.endsWith('biblebooks') ? { results: Array.from({ length: 73 }, (_, i) => [[`Book ${i + 1}`, `B${i + 1}`]]), languages: ['ENGLISH'] } : { validversions_fullname: { NABRE: 'New American|2011|en' } } };
    }, { script: { CLIENT_KEY: 'client-key', biblebooks0: '"from v3"', versions: '{}' } });
    assert.equal(env.call('getLocalizedBookNames', 'en').biblebooks[22], 'Book 23');
    env.call('getLocalizedBookNames', 'en');
    assert.equal(env.calls.length, 3);
    assert.equal(env.script.getProperty('CLIENT_KEY'), 'client-key');
});

test('a search by words sends the text as it was typed, spaces included', () => {
    const env = addon(server({ results: [{}], info: {} }));
    env.call('fetchSearchResults', { mode: 'words', keyword: 'pane & vino', version: 'CEI2008', exactmatch: true });
    env.call('fetchSearchResults', { mode: 'words', keyword: 'light of the world', version: 'NABRE', exactmatch: false });
    assert.equal(env.calls[1].url, env.base + 'search/keyword?keyword=pane%20%26%20vino&version=CEI2008&match=exact&return=json');
    assert.equal(env.calls[2].url, env.base + 'search/keyword?keyword=light%20of%20the%20world&version=NABRE&match=fulltext&return=json');
    assert.equal(env.dialogs.length, 2);
});

test('a search by meaning uses the hybrid route and keeps its order', () => {
    const rows = [{ chapter: 1, verse: 1, score: 0.01 }, { chapter: 2, verse: 2, score: 0.03 }];
    const env = addon(server({ results: rows, info: {} }));
    env.call('fetchSearchResults', { mode: 'meaning', keyword: 'trust in God', version: 'NABRE', exactmatch: false });
    assert.equal(env.calls[1].url, env.base + 'search/hybrid?query=trust%20in%20God&version=NABRE&limit=30&return=json');
    const { info, results } = JSON.parse(JSON.parse(env.dialogs[0].searchresults));
    assert.equal(info.mode, 'meaning');
    assert.deepEqual(results.map((r) => r.chapter), [1, 2]);
});

test('a search by words puts the most relevant verses first, and an exact phrase keeps the order of the Bible', () => {
    const chapters = (scores) => {
        const env = addon(server({ results: scores.map((score, i) => ({ chapter: i + 1, verse: 1, score })), info: {} }));
        env.call('fetchSearchResults', { mode: 'words', keyword: 'light', version: 'X', exactmatch: scores[0] === null });
        return JSON.parse(JSON.parse(env.dialogs[0].searchresults)).results.map((r) => r.chapter);
    };
    assert.deepEqual(chapters([0.1, 0.3, 0.1, 0.2]), [2, 4, 1, 3]);
    assert.deepEqual(chapters([null, null, null]), [1, 2, 3]);
});

test('a search that fails or finds nothing tells why', () => {
    const search = (mode, answer) => {
        const env = addon((url) => (isRegistration(url) ? { code: 201, body: { token: 't' } } : answer));
        env.call('fetchSearchResults', { mode, keyword: 'a $& b', version: 'X', exactmatch: false });
        assert.equal(env.dialogs.length, 0);
        return env.alerts.join();
    };
    assert.equal(search('words', { code: 422, body: { detail: 'x' } }), 'Try a longer or less common word.');
    assert.equal(search('meaning', { code: 422, body: { detail: 'x' } }), 'Try other words for that theme or idea.');
    assert.equal(search('meaning', { code: 503 }), 'Semantic search is not available right now.');
    assert.match(search('words', { code: 503 }), /SERVER ERROR/);
    assert.equal(search('words', { body: { results: [], info: {} } }), 'No results for “a $& b” in X.');
});

test('what the user typed cannot close the script of the results dialog', () => {
    const env = addon(server({ results: [{}], info: {} }));
    env.call('fetchSearchResults', { mode: 'words', keyword: '</script><b>', version: 'X', exactmatch: true });
    assert.doesNotMatch(env.dialogs[0].searchresults, /</);
    assert.equal(JSON.parse(JSON.parse(env.dialogs[0].searchresults)).info.keyword, '</script><b>');
});

test('the search texts are translated', () => {
    const env = addon(server());
    const used = ['Sidebar.html', 'SearchResults.html'].flatMap((file) => [...fs.readFileSync(new URL(file, root), 'utf8').matchAll(/__\((["'])(.*?)\1,locale\)/g)].map((m) => m[2]));
    const search = used.filter((text) => /search|verse|phrase|filter|order by|insert|words|meaning|longer|shepherd|trust in|tradition|greek|hebrew/i.test(text));
    assert.ok(search.length > 15);
    for (const text of search) {
        for (const locale of ['en', 'it', 'es', 'fr', 'de', 'pt']) { assert.ok(env.run(`translatables[${JSON.stringify(text)}]?.${locale}`), `${locale}: ${text}`); }
    }
});

// The route answers without the keyword, the version or the reference of a row
const searchAnswer = { results: [{ book: 'Genesis', bookabbrev: 'Gen', booknum: 0, univbooknum: 1, chapter: 2, verse: 4, verse_segment: 'b', verse_label: null, version: 'X', text: 'the heavens' }], errors: [], info: { ENDPOINT_VERSION: 'dev' } };

test('the results dialog gets the keyword and the version it displays', () => {
    const env = addon(server(searchAnswer));
    env.call('fetchSearchResults', { keyword: 'heavens', version: 'X', exactmatch: false });
    const { info } = JSON.parse(JSON.parse(env.dialogs[0].searchresults));
    assert.deepEqual([info.keyword, info.version, info.ENDPOINT_VERSION], ['heavens', 'X', 'dev']);
});

test('a search result can be inserted with the full reference in the heading', () => {
    const env = addon(server(searchAnswer));
    env.call('setDefaultUserProperties');
    env.user.setProperty('LayoutPrefs', JSON.stringify({ ...JSON.parse(env.user.getProperty('LayoutPrefs')), BOOKCHAPTERFULLQUERY: true }));
    env.call('fetchSearchResults', { keyword: 'heavens', version: 'X', exactmatch: false });
    env.call('docInsert', { results: JSON.parse(JSON.parse(env.dialogs[0].searchresults)).results });
    assert.equal(env.paragraphs[1].runs[0].text, 'Genesis 2,4b');
});

// ---- the document

const verse = (number, text, more = {}) => ({ book: 'Psalms', bookabbrev: 'Ps', booknum: 5, univbooknum: '23', chapter: 1, verse: number, verse_segment: null, verse_label: null, version: 'X', originalquery: 'Ps1', text, ...more });
function insert(rows, prefs = {}) {
    const env = addon(server());
    env.call('setDefaultUserProperties');
    for (const [group, values] of Object.entries(prefs)) { env.user.setProperty(group, JSON.stringify({ ...JSON.parse(env.user.getProperty(group)), ...values })); }
    env.call('docInsert', { results: rows });
    env.lines = env.paragraphs.map((p) => p.runs.map((r) => r.text).join(''));
    return env;
}

test('a lettered verse and a printed label keep the number the edition prints', () => {
    const { lines } = insert([verse('4', 'one', { verse_segment: 'a' }), verse('4', 'two', { verse_segment: 'b' }), verse('5', 'three', { verse_label: '12:1' }), verse('6', 'four', { verse_label: '' }), verse('7', '')]);
    assert.equal(lines.at(-1), ' 4a one 4b two 12:1 three four 7 ');
});

test('no words are lost in formatted lines, whatever tags they have', () => {
    const { paragraphs } = insert([verse('1', 'A psalm of <i>David</i>.\n<pof>The L<sm>ORD</sm> is <i>my</i> <sup>a</sup>shepherd;</pof>\n<poil>I <i>l<sm>ack</sm></i> nothing.</poil>\n<po3>third</po3><bq>quoted</bq>')]);
    const runs = paragraphs.flatMap((p) => p.runs);
    assert.equal(runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim(), 'XPsalms 1 1 A psalm of David. The LORD is my ashepherd;I lack nothing.thirdquoted');
    const style = (text) => runs.find((r) => r.text === text).style;
    assert.equal(style('my').Italic, true);
    assert.equal(style('ORD').FontSize, 9);
    assert.equal(style('a').TextAlignment, 'SUPERSCRIPT');
    assert.deepEqual([style('ack').Italic, style('ack').FontSize], [true, 9]);
    assert.equal(style(' is ').Italic, false);
});

test('each line of poetry is a paragraph', () => {
    const { lines } = insert([verse('1', '<pof>a</pof>\n<poi>b</poi>'), verse('2', '<po>c</po>')]);
    assert.deepEqual(lines.slice(2), [' 1 \ta', 'b', ' 2 \tc']);
});

test('without the formatting of the version there are no tags', () => {
    const { lines } = insert([verse('1', '<pof>The L<sm>ORD</sm>, <i>my</i></pof>\n<bq>b</bq>')], { ParagraphStyles: { NOVERSIONFORMATTING: true } });
    assert.equal(lines.at(-1).replace(/\s+/g, ' '), ' 1 The LORD, my b');
});

test("the book's name in the user's language does not depend on the order of the edition", () => {
    const env = addon(server());
    env.script.setProperties({ v4_metadatasource: env.base, v4_languages: '["English"]', ...Object.fromEntries(Array.from({ length: 73 }, (_, i) => [`v4_biblebooks${i}`, JSON.stringify([[`Book ${i + 1}`, `B${i + 1}`]])])) });
    env.call('setDefaultUserProperties');
    env.user.setProperty('LayoutPrefs', JSON.stringify({ ...JSON.parse(env.user.getProperty('LayoutPrefs')), BOOKCHAPTERFORMAT: 1 }));
    env.call('docInsert', { results: [verse('1', 'x')] });
    assert.equal(env.paragraphs[1].runs[0].text, 'Book 23 1');
});

test('the full reference in the heading has no leftover of the chapter', () => {
    const heading = (originalquery) => insert([verse('3', 'x', { originalquery })], { LayoutPrefs: { BOOKCHAPTERFULLQUERY: true } }).lines[1];
    assert.equal(heading('Ps113b,3-4'), 'Psalms 1,3-4');
    assert.equal(heading('Sal113b(115),3'), 'Psalms 1,3');
    assert.equal(heading('115(113b),3'), 'Psalms 1,3');
    assert.equal(heading('1Cor13,4'), 'Psalms 1,4');
});

test('the cache leaves the properties of the published v3 add-on alone', () => {
    const v3 = { biblebooks0: '[["v3 book","v3"]]', languages: '["English"]', versions: '{"CEI2008":"CEI|2008|it"}', CEI2008IDX: '{}' };
    const env = addon((url) => {
        if (isRegistration(url)) { return { body: { token: 'token-1' } }; }
        return { body: url.endsWith('biblebooks') ? { results: Array.from({ length: 73 }, (_, i) => [[`Book ${i + 1}`, `B${i + 1}`]]), languages: ['ENGLISH'] } : { validversions_fullname: { NABRE: 'New American|2011|en' } } };
    }, { script: { CLIENT_KEY: 'client-key', ...v3 } });
    assert.equal(env.call('getLocalizedBookNames', 'en').biblebooks[0], 'Book 1');
    for (const [key, value] of Object.entries(v3)) { assert.equal(env.script.getProperty(key), value, key); }
    const added = env.script.getKeys().filter((key) => key !== 'CLIENT_KEY' && !(key in v3));
    assert.equal(added.length, 76);
    assert.ok(added.every((key) => key.startsWith('v4_')), added.join());
});

test('the dialogs read the cached metadata through the prefix', () => {
    for (const file of ['Sidebar.html', 'Settings.html']) {
        const html = fs.readFileSync(new URL(file, root), 'utf8');
        const reads = [...html.matchAll(/scriptProperties\.getProperty\(([^)]*)\)/g)].map((match) => match[1]);
        assert.ok(reads.length > 0, file);
        for (const read of reads) { assert.match(read, /^CACHEPREFIX\+/, file); }
    }
});

const john = { version: 'NABRE', book: 'John', bookabbrev: 'Jn', univbooknum: 50, chapter: 3, verse: 16, verse_label: '16', originalquery: 'Jn3,16', text: 'For God so loved <sm>the</sm> world' };
const insertQuote = (env) => {
    env.call('setDefaultUserProperties');
    return env.call('insertQuote', { query: 'Jn3,16', version: 'NABRE', text_tradition: 'GREEK' });
};

test('a quote is fetched and inserted in one call, which gives back only the messages', () => {
    const env = addon(server({ results: [john], errors: [{ errNum: 1, errMessage: 'x' }], notices: [{ message: 'n' }], info: {} }));
    const answer = JSON.parse(JSON.stringify(insertQuote(env)));
    assert.match(env.paragraphs.flatMap((p) => p.runs).map((r) => r.text).join(''), /For God so loved the world/);
    assert.deepEqual(answer, { errors: [{ errNum: 1, errMessage: 'x' }], notices: [{ message: 'n' }], failure: '' });
});

test('nothing is inserted when the request fails or finds nothing', () => {
    const failed = addon((url) => (isRegistration(url) ? { code: 201, body: { token: 't' } } : { code: 500 }));
    assert.equal(insertQuote(failed), false);
    assert.equal(failed.alerts.length, 1);
    const empty = addon(server());
    assert.equal(insertQuote(empty).failure, '');
    assert.equal(failed.paragraphs.length + empty.paragraphs.length, 0);
});

test('when the insert fails, the messages of the server are not lost', () => {
    const env = addon(server({ results: [john], errors: [], notices: [{ message: 'n' }], info: {} }));
    env.run("docInsert = () => { throw new Error('no cursor'); }");
    const answer = insertQuote(env);
    assert.equal(answer.failure, 'no cursor');
    assert.equal(answer.notices[0].message, 'n');
});

test('each piece of text is styled with two calls, also with the formatting of the version', () => {
    const env = insert([{ ...john, text: 'a <sm>LORD</sm> <i>b</i> <speaker>S</speaker> <sup>1</sup>' }]);
    const runs = env.paragraphs.flatMap((p) => p.runs);
    assert.deepEqual(runs.filter((r) => r.calls !== 2), []);
    const styleOf = (text) => runs.find((r) => r.text.trim() === text).style;
    assert.ok(styleOf('LORD').FontSize < styleOf('a').FontSize);
    assert.equal(styleOf('b').Italic, true);
    assert.equal(styleOf('S').BackgroundColor, '#9A9A9A');
    assert.equal(styleOf('S').Bold, true);
    assert.equal(styleOf('1').TextAlignment, 'SUPERSCRIPT');
    assert.equal(styleOf('a').TextAlignment, 'NORMAL');
});

test('every line of poetry is indented, not only the first one of a verse', () => {
    const env = insert([
        verse('1', 'In prose'),
        verse('2', '<po>one</po>\n<poi>two</poi>\n<poil>three</poil>'),
        verse('3', '<po>four</po>\n<po3>five</po3>'),
        verse('4', 'He said: <po>six</po>')
    ], { ParagraphStyles: { LEFTINDENT: 1, INTERFACEINCM: false } });
    const line = (text) => {
        const par = env.paragraphs.find((p) => p.runs.some((r) => r.text === text));
        return [par.firstLine - 72, par.indent - 72].map((points) => Math.round(points * 10) / 10).concat(par.runs.some((r) => r.text === '\t'));
    };
    //[where the line starts, where it continues when it wraps, whether a tab follows the number]
    assert.deepEqual(line('In prose'), [0, 0, false]);
    assert.deepEqual(line('one'), [14.4, 14.4, false]); //the number is at the end of the prose
    assert.deepEqual(line('two'), [21.6, 21.6, false]);
    assert.deepEqual(line('three'), [21.6, 21.6, false]);
    assert.deepEqual(line('four'), [0, 14.4, true]);
    assert.deepEqual(line('five'), [28.8, 28.8, false]);
    assert.deepEqual(line('six'), [14.4, 14.4, false]);
});

test('there is one space between a verse number and the text, and between verses', () => {
    const text = (rows, prefs) => insert(rows, prefs).lines.join('\n');
    const prose = [verse('1', 'One. '), verse('2', ' Two. '), verse('3', ' <i>Three</i>. \n'), verse('4', 'Four.')];
    assert.match(text(prose), / 1 One\. 2 Two\. 3 Three\. 4 Four\./);
    assert.match(text(prose, { ParagraphStyles: { NOVERSIONFORMATTING: true } }), / 1 One\. 2 Two\. 3 Three\. 4 Four\./);
    assert.match(text([verse('1', '<pof> One</pof>\n<poi>two</poi>'), verse('2', ' Three')], { ParagraphStyles: { NOVERSIONFORMATTING: true } }), / 1 One two 2 Three/);
    //without numbers the verses are still apart, whether or not their texts have a space
    const hidden = { LayoutPrefs: { SHOWVERSENUMBERS: 2 } };
    assert.match(text(prose, hidden), /(^|\n)One\. Two\. Three\. Four\./);
    assert.match(text([verse('1', 'One.'), verse('2', 'Two.', { verse_label: '' })]), / 1 One\. Two\./);
    //a number that the edition prints without text already ends with a space
    for (const next of ['Two.', '<i>Two</i>.']) {
        for (const NOVERSIONFORMATTING of [false, true]) {
            const prefs = { ParagraphStyles: { NOVERSIONFORMATTING } };
            assert.match(text([verse('1', ''), verse('2', next, { verse_label: '' }), verse('3', 'Three.')], prefs), / 1 Two\. 3 Three\./);
            assert.match(text([verse('1', ''), verse('2', next), verse('3', 'Three.')], prefs), / 1 2 Two\. 3 Three\./);
        }
    }
    const inline = { LayoutPrefs: { BOOKCHAPTERPOSITION: 3 } };
    assert.doesNotMatch(text([verse('1', 'One.'), verse('2', '')], inline), /  /);
    assert.match(text([verse('1', 'One.'), verse('2', '')], inline), / 1 One\. 2 \S/);
});

test('the textual tradition goes to the server under its name', () => {
    const env = addon(server());
    env.call('fetchData', { query: 'Est1', version: 'NABRE', text_tradition: 'HEBREW' });
    assert.equal(env.calls[1].payload.text_tradition, 'HEBREW');
});
