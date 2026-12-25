import { Link, createFileRoute } from '@tanstack/react-router';
import { UserButton } from '@uru-intelligence/app/react';

import { PageError } from '../page-error';
import { SignInProvider } from '../sign-in-provider';
import { loadHome } from '../team.functions';

export const Route = createFileRoute('/')({
    loader: () => loadHome(),
    component: HomeRoute,
    errorComponent: PageError,
});

function HomeRoute() {
    const home = Route.useLoaderData();
    const fields = home.rows[0] === undefined ? [] : Object.keys(home.rows[0]);
    return (
        <SignInProvider deploymentId={home.deploymentId}>
            <UserButton afterSignOut={() => window.location.assign('/sign-in')} />
            <h1 className="page-heading">{home.settings.teamName}</h1>
            <p className="page-subtitle">
                {home.settings.welcome === '' ? 'Signed in.' : home.settings.welcome}{' '}
                <span className="pill">{home.role}</span>
            </p>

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
        </SignInProvider>
    );
}
