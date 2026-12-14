import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
    component: HomeRoute,
});

function HomeRoute() {
    return (
        <>
            <h1 className="page-heading">Revenue overview</h1>
            <p className="page-subtitle">
                Unbound hosted app starter. Add source intent and approved bindings
                before enabling backend capabilities.
            </p>

            <div className="stat-row">
                <div className="stat">
                    <p className="stat-label">Rows</p>
                    <p className="stat-value">—</p>
                </div>
                <div className="stat">
                    <p className="stat-label">Source</p>
                    <p className="stat-value">Not connected</p>
                </div>
                <div className="stat">
                    <p className="stat-label">Rendering</p>
                    <p className="stat-value">Static shell</p>
                </div>
            </div>

            <section className="card">
                <h2 className="card-title">Starter state</h2>
                <p className="status-message">
                    No dataset, secret, external connection, query, action, job, or
                    server function is configured.
                </p>
                <p className="status-message">
                    Declare intent in root <code>uru.json</code> and bind each selected
                    resource explicitly before adding runtime calls.
                </p>
            </section>
        </>
    );
}
