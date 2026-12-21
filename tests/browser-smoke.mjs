import assert from 'node:assert/strict';

const origin = 'http://127.0.0.1:4173';
const tabs = await (await fetch('http://127.0.0.1:9339/json/list')).json();
const tab = tabs.find(entry => entry.type === 'page' && !entry.url.startsWith('chrome-extension:'));
assert.ok(tab, 'No browser page target');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});
const callbacks = new Map();
const errors = [];
const external = [];
let id = 0;
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { resolve, reject } = callbacks.get(message.id);
    callbacks.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') {
    errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  }
  if (message.method === 'Network.requestWillBeSent') {
    const url = message.params.request.url;
    if (/^https?:/.test(url) && !url.startsWith(origin + '/')) external.push(url);
  }
};
const command = (method, params = {}) => new Promise((resolve, reject) => {
  callbacks.set(++id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const definitions = () => {
  globalThis.sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  globalThis.until = async fn => {
    for (let i = 0; i < 50; i++) { if (await fn()) return; await sleep(50); }
    throw new Error((document.querySelector('#toolBody') || document.body).innerText.slice(0, 1500));
  };
  globalThis.openTool = async id => {
    go('#/t/' + id);
    await sleep(100);
    await until(() => document.querySelector('#toolBody'));
  };
  globalThis.get = label => document.querySelector('#toolBody [aria-label="' + label + '"]');
  globalThis.set = (label, value, event = 'input') => {
    const input = get(label);
    if (!input) throw new Error('Missing control: ' + label);
    input.value = value;
    input.dispatchEvent(new Event(event, { bubbles: true }));
  };
  globalThis.click = label => {
    const button = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === label);
    if (!button) throw new Error('Missing button: ' + label);
    if (button.disabled) throw new Error('Disabled button: ' + label);
    button.click();
  };
  globalThis.body = () => document.querySelector('#toolBody').innerText;
  globalThis.upload = (files, index = 0) => {
    const input = document.querySelectorAll('#toolBody input[type=file]')[index];
    const transfer = new DataTransfer();
    files.forEach(f => transfer.items.add(f));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  globalThis.captured = [];
  const blobs = new Map();
  const createObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = blob => {
    const url = createObjectURL(blob);
    blobs.set(url, blob);
    return url;
  };
  document.addEventListener('click', event => {
    if (event.target instanceof HTMLAnchorElement && event.target.download) {
      event.preventDefault();
      const { download: name, href } = event.target;
      captured.push(Promise.resolve({ name, blob: blobs.get(href) }));
    }
  });
  globalThis.lastDownload = async stem => {
    await until(async () => captured.length && (await captured.at(-1)).name.startsWith(stem));
    return (await captured.at(-1)).blob;
  };
};

const cases = {
  calc: async () => { set('Expression', '25×4'); await until(() => document.querySelector('.calc-val').textContent === '100'); },
  units: async () => { set('From unit', 'm', 'change'); set('To unit', 'km', 'change'); set('Value to convert', '1000'); await until(() => document.querySelector('.calc-val').textContent.trim() === '1'); },
  json: async () => { set('JSON input', '{"z":2,"a":1}'); click('Sort keys'); if (!get('JSON input').value.startsWith('{\n  "a"')) throw Error(get('JSON input').value); },
  base64: async () => { set('Input', 'Hello'); await until(() => get('Output').value === 'SGVsbG8='); },
  url: async () => { set('Input', 'a b'); await until(() => get('Output').value === 'a%20b'); },
  counter: async () => { set('Text to analyse', 'one two three'); await until(() => /Words\s+3|3\s+Words/i.test(body())); },
  case: async () => { set('Source text', 'hello'); click('UPPERCASE'); await until(() => get('Converted text').value === 'HELLO'); },
  markdown: async () => { set('Markdown source', '# Example\n\n![a](https://example.com/image.png)'); await until(() => Array.from(document.querySelectorAll('#toolBody h1')).some(n => n.textContent === 'Example')); if (document.querySelector('#toolBody img')) throw Error('Preview loaded an image'); },
  regex: async () => { set('Pattern', 'cat'); set('Sample text', 'cat cat'); set('Replacement', 'dog'); click('Test now'); await until(() => body().includes('dog dog')); click('g'); await until(() => body().includes('dog cat')); },
  password: async () => { click('Regenerate'); await until(() => /^[^\s]{20}$/.test(document.querySelector('.out.select').textContent)); },
  hash: async () => { set('Text to hash', 'abc'); await until(() => body().includes('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')); },
  uuid: async () => { set('How many UUIDs', '2', 'change'); click('Generate'); click('Download .txt'); const blob = await lastDownload('uuids.txt'); const ids = (await blob.text()).trim().split('\n'); if (ids.length !== 2 || !ids.every(v => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v))) throw Error(ids); },
  qr: async () => { set('Content to encode', 'Hello QR'); await until(() => document.querySelector('svg[aria-label="QR code"]')); click('Download PNG'); const png = await lastDownload('qr'); if (new Uint8Array(await png.arrayBuffer()).slice(0, 4).join() !== '137,80,78,71') throw Error(png.type); },
  imgcompress: async () => { await imageTest('image/png', 8); },
  imgconvert: async () => { await imageTest('image/webp', 12); },
  pdf: async () => {
    await loadScript('vendor/pdf-lib.min.js');
    const src = await PDFLib.PDFDocument.create();
    src.addPage();
    const data = await src.save();
    const files = [new File([data], 'one.pdf', {type:'application/pdf'}), new File([data], 'two.pdf', {type:'application/pdf'})];
    upload(files);
    await until(() => body().includes('two.pdf'));
    click('Merge & download');
    const merged = await lastDownload('merged-');
    if ((await PDFLib.PDFDocument.load(await merged.arrayBuffer())).getPageCount() !== 2) throw Error('Expected 2 merged pages');
    click('Split');
    upload([new File([merged], 'merged.pdf', {type:'application/pdf'})], 1);
    await until(() => body().includes('merged.pdf'));
    set('Page range', '2');
    click('Extract range');
    const extracted = await lastDownload('extracted-pages.pdf');
    if ((await PDFLib.PDFDocument.load(await extracted.arrayBuffer())).getPageCount() !== 1) throw Error('Expected 1 extracted page');
    const zipButton = [...document.querySelectorAll('#toolBody button')].find(b => b.textContent.startsWith('Every page'));
    zipButton.click();
    const splitArchive = await lastDownload('merged-pages.zip');
    const zip = await window.JSZip.loadAsync(await splitArchive.arrayBuffer());
    if (Object.keys(zip.files).length !== 2) throw Error('Expected one PDF per page');
  },
  color: async () => { set('Hex value', '#ff0000'); await until(() => get('Red').value === '255' && get('Green').value === '0' && get('Blue').value === '0'); },
  timestamp: async () => { set('Timestamp', '1'); await until(() => body().includes('1970-01-01T00:00:01.000Z')); },
  pomodoro: async () => { click('Start'); await until(() => /pause/i.test(body())); click('Pause'); click('Reset'); await until(() => body().includes('25:00')); },
  expenses: async () => {
    set('Amount', '12.34'); set('Note', 'Coffee');
    click('Add entry'); await until(() => body().includes('Coffee'));
    click('Export CSV'); const csv = await (await lastDownload('expenses.csv')).text(); if (!csv.includes('"12.34","Coffee"')) throw Error(csv);
  }
};

async function run() {
  await command('Page.enable');
  await command('Network.enable');
  await command('Runtime.enable');
  const navigation = await command('Page.navigate', { url: origin + '/' });
  console.log('Navigation:', navigation);
  for (let attempt = 0; attempt < 40; attempt++) {
    if (await evaluate('typeof go === "function"')) break;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  console.log('Page:', await evaluate('({url:location.href, title:document.title, state:document.readyState, go:typeof go, text:document.body?.innerText.slice(0,250)})'));
  assert.equal(await evaluate('typeof go'), 'function');
  const imageTest = async (expected, size) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').fillRect(0, 0, size, size);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    upload([new File([png], 'test.png', {type:'image/png'})]);
    await until(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Download' && !b.disabled));
    click('Download');
    const blob = await lastDownload('test-odt.');
    if (blob.type !== expected) throw Error(blob.type);
    const bitmap = await createImageBitmap(blob);
    if (bitmap.width !== size || bitmap.height !== size) throw Error('Wrong output size');
  };
  await evaluate('(' + definitions + ')(); globalThis.imageTest = ' + imageTest);
  let passed = 0;
  for (const [name, test] of Object.entries(cases)) {
    try { await evaluate('(async () => { await openTool(' + JSON.stringify(name) + '); await (' + test + ')(); })()'); console.log('PASS', name); passed++; }
    catch (error) { console.error('FAIL', name, error.message); }
  }
  await evaluate(`(async () => {
    go('#/about'); await until(() => document.querySelector('#srcBtn'));
    click('Download source');
    const archive = await lastDownload('opendev-toolkit-source.zip');
    const zip = await JSZip.loadAsync(await archive.arrayBuffer());
    for (const name of ['index.html', '.github/workflows/pages.yml', 'vendor/pdf-lib.min.js']) {
      if (!zip.file(name)) throw new Error('Missing: ' + name);
    }
  })()`);
  console.log('PASS source ZIP');
  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  let mobileFailures = 0;
  for (const name of Object.keys(cases)) {
    const width = await evaluate('(async () => { await openTool(' + JSON.stringify(name) + '); return [innerWidth, document.documentElement.scrollWidth]; })()');
    if (width[1] > 390) { console.error('MOBILE OVERFLOW', name, width); mobileFailures++; }
  }
  console.log('Browser tools:', passed + '/' + Object.keys(cases).length);
  console.log('Unexpected exceptions:', errors.length, errors);
  console.log('Third-party requests:', external.length, external);
  console.log('Mobile overflow:', mobileFailures);
  assert.equal(errors.length, 0);
  assert.equal(external.length, 0);
  assert.equal(passed, Object.keys(cases).length);
  assert.equal(mobileFailures, 0);
}

try { await run(); } finally { socket.close(); }
