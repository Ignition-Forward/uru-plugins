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

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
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
            </body>
        </html>
    );
}
