import { Link, createFileRoute } from '@tanstack/react-router';
import { UserButton } from '@uru-intelligence/app/react';

import { PageError } from '../page-error';
import { SignInProvider } from '../sign-in-provider';
import { Loading, Skeleton, SkeletonTable, WhenLoaded, pageFirst } from '../skeleton';
import { loadHome } from '../team.functions';
import type { HomeView } from '../team.functions';

export const Route = createFileRoute('/')({
    loader: () => pageFirst(loadHome()),
    component: HomeRoute,
    pendingComponent: HomeLoading,
    errorComponent: PageError,
});

function HomeRoute() {
    return (
        <WhenLoaded data={Route.useLoaderData().data} loading={<HomeLoading />}>
            {home => <Home home={home} />}
        </WhenLoaded>
    );
}

function HomeLoading() {
    return (
        <Loading label="Loading the team records">
            <div className="account" />
            <h1 className="page-heading">
                <Skeleton width="40%" />
            </h1>
            <p className="page-subtitle">
                <Skeleton width="55%" />
            </p>
            <section className="card">
                <h2 className="card-title">Team records</h2>
                <SkeletonTable columns={4} />
            </section>
        </Loading>
    );
}

function Home({ home }: { readonly home: HomeView }) {
    const fields = home.rows[0] === undefined ? [] : Object.keys(home.rows[0]);
    return (
        <SignInProvider deploymentId={home.deploymentId}>
            <div className="account">
                <UserButton afterSignOut={() => window.location.assign('/sign-in')} />
            </div>
            <h1 className="page-heading">{home.settings.teamName}</h1>
            <p className="page-subtitle">
                {home.settings.welcome === '' ? 'Signed in.' : home.settings.welcome}{' '}
                <span className="pill">{home.role}</span>
            </p>

            <section className="card">
                <h2 className="card-title">Team records</h2>
                {home.rows.length === 0 ? (
                    <p className="status-message">No records yet.</p>
                ) : (
                    <table className="data-table">
                        <thead>
                            <tr>
                                {fields.map(field => (
                                    <th key={field}>{field}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {home.rows.map((row, index) => (
                                <tr key={row['id'] ?? String(index)}>
                                    {fields.map(field => (
                                        <td key={field}>{row[field]}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>

            {home.admin ? (
                <nav className="actions">
                    <Link className="btn" to="/settings">
                        Settings
                    </Link>
                    <Link className="btn" to="/people">
                        People and roles
                    </Link>
                </nav>
            ) : null}
        </SignInProvider>
    );
}
