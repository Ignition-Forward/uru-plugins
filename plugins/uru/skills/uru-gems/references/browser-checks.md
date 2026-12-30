## Contents

- [Check a page with one call](#check-a-page-with-one-call)
- [Behavior checks](#behavior-checks)
- [Choose the address for a saved Version](#choose-the-address-for-a-saved-version)
- [Verifying a Gem you cannot see](#verifying-a-gem-you-cannot-see)

## Check a page with one call

After each saved Version, and before you publish or say that a page works:

```json
{ "op": "page_check", "path": "library/Apps/Orders.gem", "version_id": "<version.id>",
  "page_path": "/orders", "role": "clerk",
  "steps": [{ "click": "New order" }, { "fill": "Customer", "value": "Ada" }, { "click": "Save" }] }
```

Uru opens the page in its own browser at a desktop size and a phone size.
In Executor, use `gems.page_check`; in the CLI,
`uru gems versions check <version> --page /orders --role clerk`.
Only `version_id` is required. `page_path` is `/` when you leave it out.

- `status: "preparing"`: send the same call again in a few seconds.
- `problems` is the list to fix. An empty list means that nothing broke, not
  that the page is right. Read `views[].text` and open `views[].picture_url`.
- `role` opens the page as you, with that role of `uru.json`. Check each role
  on a page that it must not see too: the text shows what it can read.
- `steps` run at the desktop size only, so a save runs once. The phone
  picture shows the page as it opens. A step can change the test data that
  all previews of the Gem share, never live data.
- A check sends no email, calls no connected app and no AI, starts no job,
  and changes no stored value, file or person. A write with Dataset SQL is
  refused too. `not_run_in_a_check` lists each refused call that the page saw.
  If your server code catches the error, the call is not in the list.
- Code that calls another service with its own secret does run. Do not click
  such a button in a check.
- `with_sample_rows` is a second look at the same page, without the steps. Uru
  puts up to 30 sample rows in each table that `uru.json` declares, and takes
  them away after the look. Read `views[].text` there: a sum or a word that does
  not fit the rows, such as "$0.00 due" beside an unpaid bill, is not in
  `problems`. A page that is too wide only with rows is in the main `problems`.
  An error in this look can come from a sample text that does not have the form
  your code expects, so check that first. `tables_without_sample_rows` lists the
  tables that got none. It is `null` when the Gem declares no tables, or when
  the first look did not open the page or took too long. Empty `views` mean
  that the second look did not finish.
- `other_sites_not_opened` lists other sites that the page asks for. The
  check does not open them, so a map or a font from there is missing in the
  picture.

When the call answers `gem_page_check_off`, use the steps below.

## Behavior checks

Check behavior, not only build success.

- Test one main user path.
- Test empty, error, and permission states.
- Test the loading state of each screen with slow data
  ([the steps](loading.md#check-it-with-slow-data)).
- Test the main path at a phone width too (390 by 844). No page may scroll
  sideways, and each button must be easy to tap.
- Use server-side Dataset pagination and aggregates.
- Inspect build and runtime logs after a failure.
- Return durable run or Release ids for long work.
- Keep published quota, retry, cached, queued, running, and failed states
  visible.

## Choose the address for a saved Version

Use `draft_preview` only in the Uru chat that holds the draft. Outside
that chat, use a saved Version. When the answer has `live_preview`, a
running copy of the Gem follows each save, and the Gem page can show it
beside the chat. Open its `url` to check the newest save. It is null until
the state is ready. Read its `log` when the page is wrong. Keep the same Gem ID throughout.

1. If you already have the saved `version.id`, skip the save. To save
   Current, call `version_save` without files. Set `source_revision_id`
   to the revision from your write (`state.sourceRevisionId` in Executor).
2. Pass `version.id` as `version_id` to `version_get` while the build runs.
   Stop on failure. Do not save again to check progress.
3. When ready, call `version_preview` with that `version_id` and a unique
   `idempotency_key`. While the preview is preparing, retry with the same
   Version and key. These steps do not publish the Gem or move a Share.

When `version_preview` is ready, keep both addresses private.

- For a Gem that reads a Dataset through `window.uru`, open
  `library_version_url` (`libraryVersionUrl` in the CLI) in a new tab.
  Sign in with edit access. If needed, select the Version in Library.
  Check the rows inside the frame.
- **Library can open a matching live Release.** Use a separate test Gem
  and test data for write checks.
- For a direct page check, `preview_url` (`previewUrl` in the CLI) opens the
  Gem host. Its signed link lasts about two minutes. Request a new preview
  for the same Version if it expires. This address can lack the Uru frame
  that provides `window.uru`. It opens with no person signed in. When a
  page there answers a server error, a browser shows a page of Uru with the
  same status. Read the error of the Gem in its runtime logs.

## Verifying a Gem you cannot see

Use the signed-in browser for Library checks. The script below starts a
fresh browser without your Uru session.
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
// ~/verify.mjs — run with: node ~/verify.mjs <url>
import { chromium } from 'playwright';

const url = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
await page.screenshot({ path: 'gem.png', fullPage: true });

console.log('status', response.status());
console.log('title', await page.title());
console.log('text length', (await page.innerText('body')).length);
console.log('console errors', errors.length ? errors : 'none');

await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: 'gem-phone.png', fullPage: true });
const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log('phone', wide > 0 ? `scrolls sideways by ${wide}px` : 'fits');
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
