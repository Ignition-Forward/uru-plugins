## Behavior checks

Check behavior, not only build success.

- Test one main user path.
- Test empty, loading, error, and permission states.
- Use server-side Dataset pagination and aggregates.
- Inspect build and runtime logs after a failure.
- Return durable run or Release ids for long work.
- Keep published quota, retry, cached, queued, running, and failed states
  visible.

## Verifying a Gem you cannot see

Use these checks for both the preview and the published share URL.
`curl` on a Gem that renders in JavaScript returns the empty shell — a `<div
id="root">` and a script tag — with HTTP 200. A build that succeeded and a page
that throws on first paint look identical from there.

**Open it in a real browser.** Use an available connected browser first.
If this sandbox has no browser, install one **once per sandbox**. It stays
for the rest of the thread.

```bash
cd ~ && npm install playwright && npx playwright install --with-deps chromium
```

Then load the share URL and look at what the person will see:

```javascript
// ~/verify.mjs — run with: mkdir -p /home/user/work && node ~/verify.mjs <url>
import { chromium } from 'playwright';

const url = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
await page.screenshot({ path: '/home/user/work/gem.png', fullPage: true });

console.log('status', response.status());
console.log('title', await page.title());
console.log('text length', (await page.innerText('body')).length);
console.log('console errors', errors.length ? errors : 'none');
await browser.close();
```

What makes it a real check rather than a ritual:

- **`waitUntil: 'networkidle'`.** A JavaScript Gem has not rendered when the
  document loads. Screenshot too early and you photograph the empty shell.
- **Collect console and page errors.** A Gem that throws still returns 200 and
  still screenshots — as a blank page. The error list is what tells them apart.
- **Read the screenshot.** Look at it. Do not report a Gem as working because
  the script exited zero.
- **Check the text length.** A page whose body has almost no text rendered
  nothing, whatever the status code said.

**Never verify a local build over `file://`.** A bundler emits an absolute asset
path — `<script type="module" src="/assets/index-abc.js">` — and over `file://`
the browser refuses to load it at all: *"Cross origin requests are only
supported for protocol schemes: chrome, chrome-untrusted, data, http, https."*
Measured on the same built Gem, twice:

| opened as | status | body text | console |
|---|---|---|---|
| `file:///home/user/gem/dist/index.html` | **200** | **empty** | CORS refusal |
| `http://127.0.0.1:8099/` | **200** | `Gem built in the chat sandbox` | none |

Both say 200. Only the body text and the console tell them apart, which is why
both are in the script above. If you must look at a build before it is
published, serve it — `cd dist && python3 -m http.server 8099` — and open the
`http://` url.

Run this against the published share URL, not just against a preview. That
URL is what the person opens, and access controls, the runtime host and the
content security policy all apply there and nowhere else.

If a Gem genuinely cannot be checked this way, say which step you could not do
and why. Do not publish it as verified.
