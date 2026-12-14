import {
    HeadContent,
    Link,
    Outlet,
    Scripts,
    createRootRoute,
} from '@tanstack/react-router';

import appCss from '../styles.css?url';

const APP_TITLE = 'Revenue Portal';
const APP_DESCRIPTION = 'Generated Uru hosted app';
const VIEWER_SCRIPT = "(function installGemViewerRuntime(expectedParentOrigin, opaque = opaqueGemCanvasColor, readCanvas = readGemCanvasColor) {\n  if (window.parent === window)\n    return;\n  let parentOrigin = expectedParentOrigin || (document.referrer ? new URL(document.referrer).origin : null);\n  const stop = Reflect.get(window, \"__uru_stop_gem_viewer\");\n  if (typeof stop === \"function\")\n    stop();\n  const initialSession = Reflect.get(window, \"__uru_runtime_session\") || new URL(location.href).searchParams.get(\"uru_runtime_session\");\n  let runtimeSession = typeof initialSession === \"string\" ? initialSession : null;\n  const session = () => runtimeSession;\n  let pending = !1, last = \"\";\n  const read = () => {\n    pending = !1;\n    const identity = session();\n    if (!parentOrigin || typeof identity !== \"string\" || identity.length > 128)\n      return;\n    const color = readCanvas(document, window, opaque), body = document.body, naturalHeight = body ? Math.max(body.offsetHeight, body.scrollHeight) + Math.max(0, body.getBoundingClientRect().top + window.scrollY) + Math.max(0, parseFloat(getComputedStyle(body).marginBottom) || 0) : 0, overflowHeight = document.documentElement.scrollHeight > window.innerHeight ? document.documentElement.scrollHeight : 0, contentHeight = Math.min(1e6, Math.ceil(Math.max(document.documentElement.offsetHeight, naturalHeight, overflowHeight))), key = color + \":\" + contentHeight + \":\" + identity;\n    if (key === last)\n      return;\n    last = key;\n    window.parent.postMessage({\n      type: \"URU_GEM_APPEARANCE\",\n      color,\n      contentHeight,\n      __uru_runtime_session: identity\n    }, parentOrigin);\n  }, schedule = () => {\n    if (pending)\n      return;\n    pending = !0;\n    requestAnimationFrame(read);\n  }, finite = (value) => typeof value === \"number\" && Number.isFinite(value) && value >= 0 && value <= 1e6, receive = (event) => {\n    if (event.source !== window.parent || event.origin === \"null\" || !event.data || typeof event.data !== \"object\")\n      return;\n    const data = event.data, messageSession = Reflect.get(data, \"__uru_runtime_session\");\n    if (Reflect.get(data, \"type\") === \"URU_GEM_APPEARANCE_REQUEST\") {\n      if (Object.keys(data).some((key) => ![\"type\", \"__uru_runtime_session\"].includes(key)) || typeof messageSession !== \"string\" || !messageSession || messageSession.length > 128)\n        return;\n      if (expectedParentOrigin && event.origin !== expectedParentOrigin)\n        return;\n      if (runtimeSession && (messageSession !== runtimeSession || event.origin !== parentOrigin))\n        return;\n      parentOrigin = event.origin;\n      runtimeSession = messageSession;\n      last = \"\";\n      schedule();\n      return;\n    }\n    if (!parentOrigin || event.origin !== parentOrigin || messageSession !== session())\n      return;\n    if (Reflect.get(data, \"type\") !== \"URU_GEM_VIEWPORT\")\n      return;\n    if (Object.keys(data).some((key) => ![\"type\", \"mode\", \"width\", \"height\", \"safeArea\", \"displayMode\", \"__uru_runtime_session\"].includes(key)))\n      return;\n    const width = Reflect.get(data, \"width\"), height = Reflect.get(data, \"height\"), safeArea = Reflect.get(data, \"safeArea\"), displayMode = Reflect.get(data, \"displayMode\"), mode = Reflect.get(data, \"mode\");\n    if (typeof mode !== \"string\" || ![\"document\", \"app\", \"immersive\"].includes(mode))\n      return;\n    if (!finite(width) || !finite(height) || !safeArea || typeof safeArea !== \"object\" || typeof displayMode !== \"string\" || ![\"browser\", \"standalone\", \"fullscreen\"].includes(displayMode))\n      return;\n    const sides = [\"top\", \"right\", \"bottom\", \"left\"];\n    if (Object.keys(safeArea).length !== 4)\n      return;\n    if (sides.some((side) => !finite(Reflect.get(safeArea, side))))\n      return;\n    document.documentElement.style.setProperty(\"--uru-view-width\", width + \"px\");\n    document.documentElement.style.setProperty(\"--uru-view-height\", height + \"px\");\n    for (const side of sides)\n      document.documentElement.style.setProperty(\"--uru-safe-area-\" + side, String(Reflect.get(safeArea, side)) + \"px\");\n    document.documentElement.dataset.uruDisplayMode = String(displayMode);\n    document.documentElement.dataset.uruContentMode = String(mode);\n    window.dispatchEvent(new Event(\"uruviewportchange\"));\n  }, observer = new MutationObserver(schedule);\n  observer.observe(document.documentElement, {\n    attributes: !0,\n    childList: !0,\n    subtree: !0,\n    attributeFilter: [\"class\", \"style\", \"media\", \"content\"]\n  });\n  const resize = new ResizeObserver(schedule);\n  resize.observe(document.documentElement);\n  const media = matchMedia(\"(prefers-color-scheme: dark)\");\n  media.addEventListener(\"change\", schedule);\n  window.addEventListener(\"load\", schedule);\n  window.addEventListener(\"message\", receive);\n  Reflect.set(window, \"__uru_stop_gem_viewer\", () => {\n    observer.disconnect();\n    resize.disconnect();\n    media.removeEventListener(\"change\", schedule);\n    window.removeEventListener(\"load\", schedule);\n    window.removeEventListener(\"message\", receive);\n  });\n  schedule();\n})(undefined, (function opaqueGemCanvasColor(value) {\n  if (typeof value !== \"string\" || value.length > 64)\n    return null;\n  const color = value.trim();\n  if (/^#[\\da-f]{6}$/i.test(color))\n    return color;\n  const rgb = /^rgb\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*\\)$/.exec(color);\n  return rgb && rgb.slice(1).every((channel) => Number(channel) <= 255) ? color : null;\n}), (function readGemCanvasColor(doc, win, parseColor) {\n  let context = null;\n  const colorFromBrowser = (value) => {\n    const accepted = parseColor(value);\n    if (accepted)\n      return accepted;\n    const color = value.trim(), explicitAlpha = /\\/\\s*([^/]+)\\)$/.exec(color)?.[1] ?? /^(?:rgba|hsla)\\(.*,[^,]*,\\s*([^,]+)\\)$/i.exec(color)?.[1];\n    if (explicitAlpha !== void 0) {\n      const alpha = explicitAlpha.trim(), percent = alpha.endsWith(\"%\"), opacity = Number(percent ? alpha.slice(0, -1) : alpha);\n      if (!Number.isFinite(opacity) || opacity < (percent ? 100 : 1))\n        return null;\n    }\n    if (/^#[\\da-f]{4}$/i.test(color) && !/f$/i.test(color))\n      return null;\n    if (/^#[\\da-f]{8}$/i.test(color) && !/ff$/i.test(color))\n      return null;\n    if (!context) {\n      const canvas = doc.createElement(\"canvas\");\n      canvas.width = canvas.height = 1;\n      context = canvas.getContext(\"2d\", { colorSpace: \"srgb\" });\n    }\n    if (!context)\n      return null;\n    context.fillStyle = \"#010203\";\n    context.fillStyle = value;\n    if (context.fillStyle === \"#010203\") {\n      context.fillStyle = \"#040506\";\n      context.fillStyle = value;\n      if (context.fillStyle === \"#040506\")\n        return null;\n    }\n    if (/\\/|^rgba\\(/i.test(context.fillStyle))\n      return null;\n    context.clearRect(0, 0, 1, 1);\n    context.fillRect(0, 0, 1, 1);\n    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;\n    return alpha === 255 ? parseColor(`rgb(${red}, ${green}, ${blue})`) : null;\n  }, tags = doc.querySelectorAll('meta[name=\"theme-color\"]');\n  for (const tag of tags)\n    if (!tag.media || typeof win.matchMedia === \"function\" && win.matchMedia(tag.media).matches) {\n      const declared = colorFromBrowser(tag.content);\n      if (declared)\n        return declared;\n      break;\n    }\n  let edge = doc.elementFromPoint?.(1, 1) ?? doc.body;\n  while (edge) {\n    const color = colorFromBrowser(win.getComputedStyle(edge).backgroundColor);\n    if (color)\n      return color;\n    edge = edge.parentElement;\n  }\n  return doc.body ? colorFromBrowser(win.getComputedStyle(doc.body).backgroundColor) : null;\n}));";

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
            { title: APP_TITLE },
            {
                name: 'description',
                content: APP_DESCRIPTION,
            },
        ],
        links: [{ rel: 'stylesheet', href: appCss }],
    }),
    component: RootComponent,
});

function RootComponent() {
    return (
        <html lang="en">
            <head>
                <HeadContent />
            </head>
            <body>
                <div className="app-shell">
                    <header className="app-header">
                        <div className="brand">
                            <span className="brand-mark" aria-hidden="true" />
                            {APP_TITLE}
                        </div>
                        <nav className="app-nav">
                            <Link to="/" activeOptions={{ exact: true }}>
                                Overview
                            </Link>
                            <Link to="/report">Report</Link>
                        </nav>
                    </header>
                    <main className="app-main">
                        <Outlet />
                    </main>
                </div>
                <Scripts />
                <script dangerouslySetInnerHTML={{ __html: VIEWER_SCRIPT }} />
            </body>
        </html>
    );
}
