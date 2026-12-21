/**
 * Dhivi Toolkit — unit tests.
 *
 * These tests read index.html, extract the delimited CORE LOGIC block (the pure, DOM-free
 * functions that the application actually ships) and execute it inside a sandbox. That means the
 * assertions always run against real production code, with no build step and no dependencies.
 *
 * Run with: npm test
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(root + 'index.html', 'utf8');

/* ------------------------------------------------------------------ extract */
const BEGIN = '// @begin-core-logic';
const END = '// @end-core-logic';
const begin = html.indexOf(BEGIN);
const end = html.indexOf(END);
assert.ok(begin > -1, 'index.html must contain the // @begin-core-logic marker');
assert.ok(end > begin, 'index.html must contain the // @end-core-logic marker after the opening marker');

const coreSource = html.slice(begin, end);
const api = new Function(
  coreSource +
  '\nreturn { evaluateExpression, generatePassword, passwordStrength, countText, topKeywords,' +
  ' convertCase, UNIT_TABLE, convertUnit, hexToRgb, rgbToHex, rgbToHsl, hslToRgb, relLuminance,' +
  ' contrastRatio, jsonInspect, posToLineCol, sortKeysDeep, encodeB64, decodeB64, urlEncode,' +
  ' urlDecode, parseQuery, formatTimestamp, relativeTime, uuidv4, uuidv7, digestHex,' +
  ' buildRegex, runRegex, replaceRegex, renderMarkdown, formatBytes, formatNum };'
)();

/* ---------------------------------------------------------------- calculator */
describe('evaluateExpression', () => {
  test('arithmetic and precedence', () => {
    assert.equal(api.evaluateExpression('2+3*4'), 14);
    assert.equal(api.evaluateExpression('(2+3)*4'), 20);
    assert.equal(api.evaluateExpression('10-2-3'), 5);
    assert.equal(api.evaluateExpression('100/10/2'), 5);
    assert.equal(api.evaluateExpression('7%3'), 1);
  });
  test('right-associative exponent and unary minus', () => {
    assert.equal(api.evaluateExpression('2^3^2'), 512);
    assert.equal(api.evaluateExpression('-3+5'), 2);
    assert.equal(api.evaluateExpression('-(2+3)'), -5);
    assert.equal(api.evaluateExpression('2^-1'), 0.5);
  });
  test('functions, constants and angle modes', () => {
    assert.equal(api.evaluateExpression('sqrt(16)'), 4);
    assert.ok(Math.abs(api.evaluateExpression('log(1000)') - 3) < 1e-12);
    assert.ok(Math.abs(api.evaluateExpression('ln(e)') - 1) < 1e-12);
    assert.equal(api.evaluateExpression('abs(-4.5)'), 4.5);
    assert.equal(api.evaluateExpression('5!'), 120);
    assert.equal(api.evaluateExpression('sin(90)', { deg: true }), 1);
    assert.equal(Math.round(api.evaluateExpression('cos(60)', { deg: true }) * 1e12) / 1e12, 0.5);
    assert.equal(Math.round(api.evaluateExpression('sin(pi/2)', { deg: false }) * 1e12) / 1e12, 1);
  });
  test('implicit multiplication and the mod keyword', () => {
    assert.equal(Math.round(api.evaluateExpression('2pi') * 1e12) / 1e12, Math.round(Math.PI * 2 * 1e12) / 1e12);
    assert.equal(api.evaluateExpression('3(4)'), 12);
    assert.equal(api.evaluateExpression('10 mod 4'), 2);
    assert.equal(api.evaluateExpression('2×3+4÷2'), 8);
  });
  test('error handling', () => {
    assert.throws(() => api.evaluateExpression('1/0'), /zero/i);
    assert.throws(() => api.evaluateExpression('2+'), /operand/i);
    assert.throws(() => api.evaluateExpression('(2+3'), /unmatched/i);
    assert.throws(() => api.evaluateExpression('2)'), /unmatched/i);
    assert.throws(() => api.evaluateExpression('frobnicate(2)'), /unknown/i);
    assert.equal(api.evaluateExpression(''), 0);
    assert.throws(() => api.evaluateExpression('1.5!'), /integer/i);
    assert.throws(() => api.evaluateExpression('200!'), /overflow/i);
  });
});

/* ---------------------------------------------------------------- password */
describe('generatePassword', () => {
  test('honours length and enabled character classes', () => {
    const r = api.generatePassword({ length: 24, lower: true, upper: true, digit: true, symbol: true });
    assert.equal(r.password.length, 24);
    assert.match(r.password, /[a-z]/);
    assert.match(r.password, /[A-Z]/);
    assert.match(r.password, /\d/);
    assert.match(r.password, /[^a-zA-Z0-9]/);
    assert.ok(r.entropy > 100, 'full charset at 24 chars should exceed 100 bits');
  });
  test('single class only', () => {
    const r = api.generatePassword({ length: 8, lower: true, upper: false, digit: false, symbol: false });
    assert.match(r.password, /^[a-z]{8}$/);
    assert.equal(r.pool, 26);
  });
  test('avoidAmbiguous removes look-alike characters', () => {
    const r = api.generatePassword({ length: 200, lower: true, upper: true, digit: true, symbol: false, avoidAmbiguous: true });
    assert.ok(!/[Il1O0o]/.test(r.password), 'ambiguous characters must be excluded');
    assert.ok(r.pool < 26 + 26 + 10);
  });
  test('noRepeat never repeats a character', () => {
    const r = api.generatePassword({ length: 12, lower: true, upper: true, digit: true, symbol: false, noRepeat: true });
    assert.equal(new Set(r.password).size, 12);
  });
  test('validation errors', () => {
    assert.throws(() => api.generatePassword({ length: 10, lower: false, upper: false, digit: false, symbol: false }), /character set/i);
    assert.throws(() => api.generatePassword({ length: 60, lower: true, upper: false, digit: false, symbol: false, noRepeat: true }), /unique/i);

  });
  test('strength labels follow entropy thresholds', () => {
    assert.equal(api.passwordStrength(20).label, 'Weak');
    assert.equal(api.passwordStrength(50).label, 'Fair');
    assert.equal(api.passwordStrength(70).label, 'Strong');
    assert.equal(api.passwordStrength(120).label, 'Excellent');
  });
  test('two generations differ', () => {
    const a = api.generatePassword({ length: 32 }).password;
    const b = api.generatePassword({ length: 32 }).password;
    assert.notEqual(a, b);
  });
});

/* ---------------------------------------------------------------- text tools */
describe('countText', () => {
  const stats = api.countText('Hello world\n\nSecond para. Third one!');
  test('word, line, paragraph and sentence counts', () => {
    assert.equal(stats.words, 6);
    assert.equal(stats.lines, 3);
    assert.equal(stats.paragraphs, 2);
    assert.equal(stats.sentences, 2);
    assert.equal(stats.chars, 'Hello world\n\nSecond para. Third one!'.length);
    assert.equal(stats.charsNoSpace, 'HelloworldSecondpara.Thirdone!'.length);
    assert.equal(stats.unique, 6);
  });
  test('empty input is safe', () => {
    const z = api.countText('');
    assert.equal(z.words, 0);
    assert.equal(z.lines, 1);
    assert.equal(z.paragraphs, 0);
    assert.equal(z.sentences, 0);
    assert.equal(z.readMin, 0);
    assert.equal(z.avgWord, 0);
  });
  test('topKeywords drops stopwords and ranks by frequency', () => {
    const k = api.topKeywords('the cat sat on the mat and the cat smiled', 3);
    assert.deepEqual(k[0], ['cat', 2]);
    assert.ok(!k.some(x => x[0] === 'the' || x[0] === 'and'));
  });
});

describe('convertCase', () => {
  test('casing families', () => {
    assert.equal(api.convertCase('upper', 'abc Def'), 'ABC DEF');
    assert.equal(api.convertCase('lower', 'AbC'), 'abc');
    assert.equal(api.convertCase('title', 'hello world from odtk'), 'Hello World From ODTK');
    assert.equal(api.convertCase('sentence', 'hello world. my name is bob!'), 'Hello world. My name is bob!');
    assert.equal(api.convertCase('camel', 'hello world foo'), 'helloWorldFoo');
    assert.equal(api.convertCase('pascal', 'hello world'), 'HelloWorld');
    assert.equal(api.convertCase('snake', 'Hello World'), 'hello_world');
    assert.equal(api.convertCase('kebab', 'Hello World'), 'hello-world');
    assert.equal(api.convertCase('constant', 'hello world'), 'HELLO_WORLD');
    assert.equal(api.convertCase('alternating', 'abcdef'), 'aBcDeF');
    assert.equal(api.convertCase('inverse', 'AbC'), 'aBc');
  });
  test('whitespace cleanup', () => {
    assert.equal(api.convertCase('trim', '  a  \n\n\n\n b '), 'a\n\nb');
  });
  test('empty input never throws', () => {
    ['upper', 'lower', 'title', 'sentence', 'camel', 'pascal', 'snake', 'kebab', 'constant', 'alternating', 'inverse', 'trim']
      .forEach(k => assert.equal(api.convertCase(k, ''), ''));
  });
});

/* ---------------------------------------------------------------- units */
describe('convertUnit', () => {
  test('length, mass and data', () => {
    assert.equal(api.convertUnit('Length', 'km', 'm', 2.5), 2500);
    assert.ok(Math.abs(api.convertUnit('Length', 'ft', 'in', 1) - 12) < 1e-9);
    assert.equal(api.convertUnit('Mass', 'lb', 'kg', 1), 0.45359237);
    assert.equal(api.convertUnit('Data', 'KiB', 'B', 1), 1024);
    assert.equal(api.convertUnit('Data', 'GB', 'MB', 1), 1000);
    assert.equal(api.convertUnit('Time', 'h', 'min', 1.5), 90);
    assert.ok(Math.abs(api.convertUnit('Speed', 'km/h', 'm/s', 36) - 10) < 1e-9);
  });
  test('temperature with offsets and absolute zero guard', () => {
    assert.equal(api.convertUnit('Temperature', '°C', '°F', 100), 212);
    assert.equal(api.convertUnit('Temperature', '°F', '°C', 32), 0);
    assert.equal(api.convertUnit('Temperature', '°C', 'K', 0), 273.15);
    assert.throws(() => api.convertUnit('Temperature', '°C', 'K', -300), /absolute zero/i);
  });
  test('round trip', () => {
    const back = api.convertUnit('Length', 'm', 'mi', api.convertUnit('Length', 'mi', 'm', 100));
    assert.ok(Math.abs(back - 100) < 1e-9);
  });
  test('validation errors', () => {
    assert.throws(() => api.convertUnit('Length', 'parsecs', 'm', 1), /Unknown unit/i);
    assert.throws(() => api.convertUnit('Bananas', 'a', 'b', 1), /Unknown category/i);
    assert.throws(() => api.convertUnit('Length', 'm', 'ft', 'abc'), /valid number/i);
  });
});

/* ---------------------------------------------------------------- colour */
describe('colour maths', () => {
  test('hex <-> rgb with shorthand expansion', () => {
    assert.deepEqual(api.hexToRgb('#ff0000'), { r: 255, g: 0, b: 0 });
    assert.deepEqual(api.hexToRgb('fff'), { r: 255, g: 255, b: 255 });
    assert.equal(api.rgbToHex(216, 69, 31), '#d8451f');
    assert.throws(() => api.hexToRgb('#12345'), /Invalid hex/i);
    assert.throws(() => api.hexToRgb('notacolor'), /Invalid hex/i);
  });
  test('rgb <-> hsl', () => {
    assert.deepEqual(api.rgbToHsl(255, 0, 0), { h: 0, s: 100, l: 50 });
    assert.deepEqual(api.rgbToHsl(0, 0, 0), { h: 0, s: 0, l: 0 });
    const rgb = api.hslToRgb(120, 100, 50);
    assert.deepEqual(rgb, { r: 0, g: 255, b: 0 });
  });
  test('luminance and WCAG contrast', () => {
    assert.equal(api.contrastRatio(api.hexToRgb('#000000'), api.hexToRgb('#ffffff')), 21);
    assert.equal(api.contrastRatio(api.hexToRgb('#ffffff'), api.hexToRgb('#ffffff')), 1);
    assert.ok(api.relLuminance(api.hexToRgb('#ffffff')) > 0.99);
    assert.ok(api.relLuminance(api.hexToRgb('#000000')) === 0);
  });
});

/* ---------------------------------------------------------------- json */
describe('jsonInspect', () => {
  test('valid document statistics', () => {
    const r = api.jsonInspect('{"a":[1,2,{"b":true}],"c":null}');
    assert.equal(r.ok, true);
    assert.equal(r.type, 'object');
    assert.equal(r.keys, 3); /* top level a,c plus the nested b */
    assert.equal(r.arrays, 1);
    assert.equal(r.objects, 2);
    assert.equal(r.depth, 3);
    assert.ok(r.bytes > 0);
  });
  test('scalars and arrays', () => {
    assert.equal(api.jsonInspect('[1,2,3]').type, 'array');
    assert.equal(api.jsonInspect('42').type, 'number');
    assert.equal(api.jsonInspect('null').type, 'null');
  });
  test('errors carry a position and line/column', () => {
    const r = api.jsonInspect('{\n  "a": 1,\n  "b": }\n}');
    assert.equal(r.ok, false);
    assert.ok(r.pos > 0, 'a parse position should be reported');
    const lc = api.posToLineCol('{\n  "a": 1,\n  "b": }\n}', r.pos);
    assert.ok(lc.line >= 1 && lc.col >= 1);
  });
  test('empty input is a friendly error', () => {
    assert.equal(api.jsonInspect('   ').ok, false);
    assert.match(api.jsonInspect('').error, /paste/i);
  });
  test('sortKeysDeep sorts recursively without mutating input order types', () => {
    const out = api.sortKeysDeep({ b: 1, a: { d: 2, c: 3 }, e: [3, 1] });
    assert.deepEqual(Object.keys(out), ['a', 'b', 'e']);
    assert.deepEqual(Object.keys(out.a), ['c', 'd']);
    assert.deepEqual(out.e, [3, 1]);
  });
});

/* ---------------------------------------------------------------- codecs */
describe('Base64', () => {
  test('UTF-8 round trip including emoji', () => {
    const s = 'héllo wörld 🚀 中文';
    assert.equal(api.decodeB64(api.encodeB64(s)), s);
  });
  test('known vector', () => {
    assert.equal(api.encodeB64('hello'), 'aGVsbG8=');
    assert.equal(api.decodeB64('aGVsbG8='), 'hello');
  });
  test('url-safe variant swaps the alphabet and still round trips', () => {
    const raw = '??>>';
    const loose = api.encodeB64(raw, false);
    const enc = api.encodeB64(raw, true);
    assert.ok(loose.indexOf('+') >= 0, 'the standard alphabet must contain + for this input, got ' + loose);
    assert.ok(!/[+/=]/.test(enc), 'the URL-safe alphabet must not contain + / or padding');
    assert.equal(api.decodeB64(enc), raw);
    assert.notEqual(enc, loose);
  });
  test('invalid input throws a clear error', () => {
    assert.throws(() => api.decodeB64('!!!not base64!!!'), /not valid Base64/i);
    assert.throws(() => api.decodeB64('/w=='), /UTF-8/i);
    assert.throws(() => api.decodeB64('!!!'), /not valid Base64/i);
  });
});

describe('URL codec', () => {
  test('component vs full URI encoding', () => {
    assert.equal(api.urlEncode('a b/c', false), 'a%20b%2Fc');
    assert.equal(api.urlEncode('a b/c', true), 'a%20b/c');
    assert.equal(api.urlEncode('https://x.dev/?q=ünïcode', true), 'https://x.dev/?q=%C3%BCn%C3%AFcode');
  });
  test('decoding and error handling', () => {
    assert.equal(api.urlDecode('a%20b+c'), 'a b c');
    assert.throws(() => api.urlDecode('%E0%A4'), /Malformed/i);
  });
  test('parseQuery builds key/value pairs', () => {
    const p = api.parseQuery('?a=1&b=hello+world&flag');
    assert.deepEqual(p, [{ key: 'a', value: '1' }, { key: 'b', value: 'hello world' }, { key: 'flag', value: '' }]);
    assert.deepEqual(api.parseQuery(''), []);
  });
});

/* ---------------------------------------------------------------- time & ids */
describe('timestamps', () => {
  test('seconds, milliseconds and microseconds', () => {
    const a = api.formatTimestamp(1700000000, 's');
    assert.equal(a.iso, '2023-11-14T22:13:20.000Z');
    assert.equal(a.ms, 1700000000000);
    assert.equal(api.formatTimestamp(1700000000000, 'ms').iso, '2023-11-14T22:13:20.000Z');
    assert.equal(api.formatTimestamp(1700000000000000, 'us').iso, '2023-11-14T22:13:20.000Z');
  });
  test('rejects nonsense', () => {
    assert.throws(() => api.formatTimestamp('yesterday', 's'), /valid timestamp/i);
    assert.throws(() => api.formatTimestamp(NaN, 's'), /valid timestamp/i);
  });
  test('relative time phrasing', () => {
    const now = new Date('2026-01-01T00:00:00Z').getTime();
    assert.equal(api.relativeTime(new Date(now - 120000), now), '2 minutes ago');
    assert.equal(api.relativeTime(new Date(now + 7200000), now), 'in 2 hours');
    assert.equal(api.relativeTime(new Date(now), now), 'just now');
  });
});

describe('uuid', () => {
  test('v4 shape and version nibble', () => {
    const v4 = api.uuidv4();
    assert.match(v4, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  test('v7 embeds a current millisecond timestamp and the version nibble', () => {
    const v = api.uuidv7();
    assert.match(v, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const ts = parseInt(v.replace(/-/g, '').slice(0, 12), 16);
    assert.ok(Math.abs(ts - Date.now()) < 60000, 'the embedded timestamp should be within a minute of now');
    const batch = Array.from({ length: 25 }, () => api.uuidv7()).sort();
    for (let i = 1; i < batch.length; i++) {
      assert.ok(batch[i].slice(0, 13) >= batch[i - 1].slice(0, 13), 'the timestamp prefix must never go backwards');
    }
  });
  test('uniqueness across a batch', () => {
    const set = new Set(Array.from({ length: 500 }, () => api.uuidv4()));
    assert.equal(set.size, 500);
  });
});

/* ---------------------------------------------------------------- hashing */
describe('digestHex', () => {
  test('published SHA-256 test vector', async () => {
    assert.equal(
      await api.digestHex('abc', 'SHA-256'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
  test('SHA-256 of the empty string', async () => {
    assert.equal(
      await api.digestHex('', 'SHA-256'),
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });
  test('SHA-512 and SHA-384 produce the right digest lengths', async () => {
    assert.equal((await api.digestHex('x', 'SHA-512')).length, 128);
    assert.equal((await api.digestHex('x', 'SHA-384')).length, 96);
    assert.equal((await api.digestHex('x', 'SHA-256')).length, 64);
  });
  test('different inputs produce different digests', async () => {
    const a = await api.digestHex('one', 'SHA-256');
    const b = await api.digestHex('two', 'SHA-256');
    assert.notEqual(a, b);
    assert.match(a, /^[0-9a-f]{64}$/);
  });
});

/* ---------------------------------------------------------------- regex */
describe('regex engine', () => {
  test('matches with capture groups and indices', () => {
    const r = api.runRegex('(\\w+)@(\\w+)\\.com', 'g', 'mail a@b.com and c@d.com');
    assert.equal(r.count, 2);
    assert.equal(r.matches[0].text, 'a@b.com');
    assert.deepEqual(r.matches[0].groups, ['a', 'b']);
    assert.equal(r.matches[0].index, 5);
  });
  test('zero-length matches terminate', () => {
    const r = api.runRegex('a*', 'g', 'aab');
    assert.equal(r.count, 3);
    assert.deepEqual(r.matches.map(({ text, index }) => [text, index]), [['aa', 0], ['', 2], ['', 3]]);
  });
  test('replacement and validation', () => {
    assert.equal(api.replaceRegex('cat', 'gi', 'Cat cat CAT', 'dog'), 'dog dog dog');
    assert.equal(api.replaceRegex('cat', 'i', 'Cat cat CAT', 'dog', false), 'dog cat CAT');
    assert.throws(() => api.buildRegex('(', 'g'), /Invalid regular expression/i);
    assert.throws(() => api.buildRegex('', 'g'), /pattern/i);
  });
  test('g flag is added automatically', () => {
    assert.equal(api.runRegex('x', '', 'x x x').count, 3);
  });
});

/* ---------------------------------------------------------------- markdown */
describe('renderMarkdown', () => {
  test('headings, emphasis, lists and rules', () => {
    const html2 = api.renderMarkdown('# Title\n\nSome **bold** and *italic* text.\n\n- one\n- two\n\n---');
    assert.match(html2, /<h1>Title<\/h1>/);
    assert.match(html2, /<strong>bold<\/strong>/);
    assert.match(html2, /<em>italic<\/em>/);
    assert.match(html2, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
    assert.match(html2, /<hr>/);
  });
  test('ordered lists, blockquotes, links and inline code', () => {
    const h = api.renderMarkdown('1. first\n2. second\n\n> quoted\n\n`code` and [link](https://example.com)');
    assert.match(h, /<ol>/);
    assert.match(h, /<blockquote>/);
    assert.match(h, /<code>code<\/code>/);
    assert.match(h, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">link<\/a>/);
  });
  test('fenced code blocks are escaped and preserved', () => {
    const h = api.renderMarkdown('```js\nconst a = 1 < 2;\n```');
    assert.match(h, /<pre><code>/);
    assert.ok(h.includes('const a = 1 &lt; 2;'));
    assert.ok(!h.includes('1 < 2'));
  });
  test('tables render with alignment', () => {
    const h = api.renderMarkdown('| A | B |\n| --- | ---: |\n| 1 | 2 |');
    assert.match(h, /<table>/);
    assert.match(h, /<thead>/);
    assert.match(h, /text-align:right/);
  });
  test('raw HTML in user text is escaped', () => {
    const h = api.renderMarkdown('<script>alert("xss")</script>');
    assert.ok(!h.includes('<script>'), 'script tags must never survive rendering');
    assert.ok(h.includes('&lt;script&gt;'));
  });
  test('images render with alt text', () => {
    const h = api.renderMarkdown('![diagram](https://example.com/a.png "figure")');
    assert.match(h, /<img src="https:\/\/example\.com\/a\.png" alt="diagram"/);
  });
  test('dangerous link schemes are neutralised', () => {
    const h = api.renderMarkdown('[click](javascript:alert(1))');
    assert.ok(!h.includes('javascript:'), 'javascript: URLs must never be emitted');
    assert.match(h, /href="#"/);
    assert.match(h, /rel="noopener noreferrer"/);
    const img = api.renderMarkdown('![x](javascript:alert(1))');
    assert.ok(!img.includes('javascript:'), 'javascript: image sources must never be emitted');
    const ok = api.renderMarkdown('[docs](https://example.com/a?b=1&c=2)');
    assert.match(ok, /href="https:\/\/example\.com\/a\?b=1&amp;c=2"/);
  });
  test('empty input returns an empty string', () => {
    assert.equal(api.renderMarkdown(''), '');
    assert.equal(api.renderMarkdown(null), '');
  });
});

/* ---------------------------------------------------------------- helpers */
describe('formatting helpers', () => {
  test('formatBytes', () => {
    assert.equal(api.formatBytes(512), '512 B');
    assert.equal(api.formatBytes(2048), '2.0 KB');
    assert.equal(api.formatBytes(5 * 1048576), '5.00 MB');
    assert.equal(api.formatBytes(NaN), '—');
  });
  test('formatNum keeps integers readable and handles extremes', () => {
    assert.equal(api.formatNum(1234567), '1,234,567');
    assert.equal(api.formatNum(1.5), '1.5');
    assert.equal(api.formatNum(1e-9), '1.000000e-9');
    assert.equal(api.formatNum('abc'), 'abc');
  });
});

/* ------------------------------------------------------- structural checks */
describe('application structure', () => {
  test('core logic markers are balanced and DOM-free enough to run in Node', () => {
    assert.ok(coreSource.length > 5000, 'the core logic block should be substantial');
    assert.ok(!/document\./.test(coreSource), 'CORE LOGIC must not touch document.*');
    assert.ok(!/localStorage/.test(coreSource), 'CORE LOGIC must not touch localStorage');
  });

  test('all 20 tools are registered', () => {
    const declaredIds = Array.from(html.matchAll(/id: '([a-z0-9]+)'/g)).map(m => m[1]);
    const imageCalls = Array.from(html.matchAll(/defineImageTool\('[a-z]+'\);/g)).length;
    assert.equal(declaredIds.length, 18, 'expected 18 directly declared tool ids, found: ' + declaredIds.join(', '));
    assert.equal(imageCalls, 2, 'expected the two image tool factories to be invoked');
    const expected = ['calc', 'units', 'json', 'base64', 'url', 'counter', 'case', 'markdown', 'regex',
      'password', 'hash', 'uuid', 'qr', 'pdf', 'color', 'timestamp', 'pomodoro', 'expenses'];
    for (const id of expected) assert.ok(declaredIds.includes(id), 'missing tool: ' + id);
    for (const id of ['imgcompress', 'imgconvert']) assert.ok(html.includes("'" + id + "'"), 'missing tool: ' + id);
    assert.equal(new Set(declaredIds).size, declaredIds.length, 'tool ids must be unique');
  });

  test('every tool carries searchable keywords and a description', () => {
    /* 18 explicit registrations + 1 shared by defineImageTool (which registers two tools) */
    assert.equal((html.match(/keywords:/g) || []).length, 19);
    assert.equal((html.match(/desc:/g) || []).length, 19);
  });

  test('no external data endpoints — content never leaves the tab', () => {
    assert.ok(!/fetch\(\s*['"]https?:/.test(html), 'fetch() must never target an absolute URL');
    assert.ok(!/XMLHttpRequest/.test(html), 'XMLHttpRequest should not be used');
    assert.ok(!/navigator\.sendBeacon/.test(html), 'no beacons');
    assert.ok(!/localStorage\.setItem\(['"]odt\.pw/.test(html), 'passwords must never be persisted');
  });

  test('third-party libraries are loaded lazily from pinned local files', () => {
    assert.ok(!/cdn\.jsdelivr\.net|fonts\.googleapis\.com|images\.pexels\.com/.test(html), 'no third-party resource hosts');
    assert.equal((html.match(/loadScript\(/g) || []).length >= 4, true, 'libraries must be lazy-loaded');
    for (const file of ['qrcode.js', 'pdf-lib.min.js', 'jszip.min.js']) {
      assert.ok(html.includes('vendor/' + file), file + ' must be referenced locally');
      assert.ok(existsSync(root + 'vendor/' + file), file + ' must be shipped');
    }
  });

  test('local library distributions match their upstream SHA-256 hashes', () => {
    const hashes = {
      'qrcode.js': 'GK45n4EYK8nekW6cd7GV3yDMWNby1VpisIWimfG/F4A=',
      'pdf-lib.min.js': 'D5pcrQeUHwgmWGyU4InYm5GMRuXBfPLVo8b2ZuO8aU8=',
      'jszip.min.js': 'rMfkFFWoB2W1/Zx+4bgHim0WC7vKRVrq6FTeZclH1Z4='
    };
    for (const [file, expected] of Object.entries(hashes)) {
      assert.equal(createHash('sha256').update(readFileSync(root + 'vendor/' + file)).digest('base64'), expected, file);
    }
  });

  test('Markdown preview never generates a request-bearing image element', () => {
    const text = '![image](https://example.com/private.png)';
    const preview = api.renderMarkdown(text, { showImages: false });
    assert.match(preview, /Image: image/);
    assert.doesNotMatch(preview, /<img|private\.png/);
    assert.match(api.renderMarkdown(text), /<img src="https:\/\/example\.com\/private\.png"/);
    const inline = api.renderMarkdown('[label](https://example.com/`a"b`)');
    assert.doesNotMatch(inline, /href="[^"]*<code>/);
  });

  test('design tokens exist for both themes', () => {
    assert.ok(html.includes(':root{'), 'light theme tokens');
    assert.ok(html.includes('html.dark{'), 'dark theme tokens');
    assert.ok(html.includes('prefers-reduced-motion'), 'reduced motion must be respected');
  });

  test('repository files are present and non-empty', () => {
    const required = ['README.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md',
      'CHANGELOG.md', 'LICENSE', 'package.json', '.gitignore',
      '.github/workflows/ci.yml', '.github/workflows/pages.yml'];
    for (const f of required) {
      assert.ok(existsSync(root + f), 'missing repository file: ' + f);
      assert.ok(readFileSync(root + f, 'utf8').trim().length > 50, f + ' must not be empty');
    }
    assert.match(readFileSync(root + 'LICENSE', 'utf8'), /MIT License/);
    assert.match(readFileSync(root + 'README.md', 'utf8'), /^# (?:OpenDev|Dhivi) Toolkit/m);
    assert.match(readFileSync(root + 'CODE_OF_CONDUCT.md', 'utf8'), /Contributor Covenant/);
  });
});
