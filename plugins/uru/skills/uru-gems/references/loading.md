## Contents

- [The rule](#the-rule)
- [React Gem with Datasets](#react-gem-with-datasets)
- [Plain HTML Gem](#plain-html-gem)
- [App with a server (TanStack Start)](#app-with-a-server-tanstack-start)
- [Check it with slow data](#check-it-with-slow-data)

## The rule

Each screen that waits for data shows a **skeleton**: the screen's own layout,
with a moving block in place of each value. Make one per screen, from the same
components as the real screen, so the two keep the same size.

- **Show at once what needs no data**: the header, the tabs, the page title,
  card titles and column heads. Only values are blocks. When a tab depends on
  the viewer's role, draw a block for it until the role is known.
- **Keep the size.** A block takes the height of the line, card or row that
  replaces it. The top of each card stays within 20 px when the data arrives.
- **A value is a block, then the real figure.** A zero, a dash or an empty
  list before the data arrives reads as a real answer. After a failed read,
  show a dash and the error.
- **Fill each part when its own data is ready.** A slow card does not hold
  the page.
- **Keep the old figures during a refresh.** Show the skeleton only when there
  is nothing to show yet: `loading && rows.length === 0`.
- **Fade blocks in after 150 ms**, so a fast answer shows no flash.
- **End every wait.** A failed read replaces the skeleton with the error and a
  Try again button.
- **Accessible:** one `role="status"` text such as "Loading the orders", the
  blocks `aria-hidden="true"`, and no movement under
  `prefers-reduced-motion: reduce`.
- **Colors come from the Gem.** Mix the block from the text color, as the CSS
  below does, so it fits a light and a dark page.

## React Gem with Datasets

Copy the parts from [the data app](../templates/data-app/main.tsx):
`SKELETON_CSS`, `Skeleton`, `ItemsLoading`, `Stat`, and the two lines that decide
what a figure shows:

```tsx
const waiting = dataset.loading && rows.length === 0;
const known = !waiting && (rows.length > 0 || !dataset.error);
```

`waiting` draws the blocks. When `known` is false after that, the read failed:
show a dash, the error, and a Try again button that calls `dataset.refetch()`.

## Plain HTML Gem

Put the skeleton in the HTML itself. It then shows before any script runs. The
script replaces it when the data arrives, or with the error when the read fails.

```html
<style>
  .skeleton {
    display: inline-block; height: 0.8em; border-radius: 6px; vertical-align: middle;
    background: linear-gradient(90deg,
      color-mix(in srgb, currentColor 9%, transparent) 30%,
      color-mix(in srgb, currentColor 20%, transparent) 50%,
      color-mix(in srgb, currentColor 9%, transparent) 70%);
    background-size: 300% 100%;
    animation: skeleton-appear 0.2s 0.15s both, skeleton-move 1.6s linear infinite;
  }
  @keyframes skeleton-appear { from { opacity: 0; } }
  @keyframes skeleton-move { from { background-position: 100% 0; } to { background-position: 0 0; } }
  @media (prefers-reduced-motion: reduce) { .skeleton { animation: none; } }
</style>
<h2>Stock in the north</h2>
<p id="stock" role="status">
  <span class="skeleton" style="width: 8ch" aria-hidden="true"></span>
  <span style="position: absolute; clip-path: inset(50%)">Loading the stock</span>
</p>
```

Set `document.getElementById("stock").textContent` to the figure or to the
error. That removes both spans.

## App with a server (TanStack Start)

The starter has the parts in `src/skeleton.tsx`, their CSS in `src/styles.css`,
and `PageLoading` as the router's default. Two waits need two answers:

| Wait | What the person sees by default | Do this |
| --- | --- | --- |
| First opening | Nothing: the server sends no HTML until the loader ends | `pageFirst` in the loader and `WhenLoaded` around the page: the skeleton leaves with the first byte and the data follows |
| Moving to another page | The old page, as if the click did nothing | `pendingComponent` on the route, with that page's skeleton |

`src/routes/orders.tsx`, where `loadOrders` is your server function and returns
a list of `{ id, client }`:

```tsx
import { createFileRoute } from '@tanstack/react-router';

import { loadOrders } from '../orders.functions';
import { Loading, SkeletonTable, WhenLoaded, pageFirst } from '../skeleton';

export const Route = createFileRoute('/orders')({
    loader: () => pageFirst(loadOrders()),
    component: OrdersRoute,
    pendingComponent: OrdersLoading,
    errorComponent: () => <p role="alert">The orders could not load. <a href="/orders">Try again</a></p>,
});

function OrdersLoading() {
    return (
        <Loading label="Loading the orders">
            <h1 className="page-heading">Orders</h1>
            <SkeletonTable columns={['Order', 'Client']} />
        </Loading>
    );
}

function OrdersRoute() {
    return (
        <WhenLoaded data={Route.useLoaderData().data} loading={<OrdersLoading />}>
            {orders => (
                <>
                    <h1 className="page-heading">Orders</h1>
                    <table className="data-table">
                        <thead><tr><th>Order</th><th>Client</th></tr></thead>
                        <tbody>{orders.map(row => <tr key={row.id}><td>{row.id}</td><td>{row.client}</td></tr>)}</tbody>
                    </table>
                </>
            )}
        </WhenLoaded>
    );
}
```

In the browser `pageFirst` waits for the data, so the old figures stay on
screen during a refresh and when the person comes back to the page.

The page's own HTTP status is 200 from the first byte, also when the read fails
later. Find failed reads in the Gem's logs. When a page must answer with 404,
`await` the check in the loader and throw `notFound()` before `pageFirst`.

The [signed-in option](../templates/tanstack-start-app-options/signed-in/README.md)
uses this on its three pages.

## Check it with slow data

On fast test data nobody sees the skeleton. Slow the data, not the network:

1. In a copy of the Gem, add a wait of 3 seconds to each read (the server
   function, or a wrapper around the browser call).
2. Open it and take a picture at 0.5, 2 and 4 seconds, at 1200 px and at 390 px
   wide. Click to each other page and take a picture 1 second after the click.
3. Set a normal browser name (`newPage({ userAgent })`). TanStack Start treats
   `HeadlessChrome` as a search robot and sends it the finished page, so the
   skeleton never shows.
4. Take the pictures with a CDP session (`Page.captureScreenshot`) and start
   `page.goto` without `await`. `page.screenshot` can wait for the page to
   finish loading.
5. Make one read fail and check that the skeleton turns into the error.

Done means: a skeleton in the shape of the screen at 0.5 and 2 seconds, real
figures at 4 seconds, no zero or empty list before them, and card tops within
20 px. Remove the waits before you save.
