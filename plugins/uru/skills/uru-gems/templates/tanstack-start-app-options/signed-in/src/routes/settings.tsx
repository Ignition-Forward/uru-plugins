import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { PageError } from '../page-error';
import { Loading, Skeleton, SkeletonTable, WhenLoaded, pageFirst } from '../skeleton';
import { loadSettings, saveSettings } from '../team.functions';
import type { Guarded, SettingsView } from '../team.functions';

export const Route = createFileRoute('/settings')({
    loader: () => pageFirst(loadSettings()),
    component: SettingsRoute,
    pendingComponent: SettingsLoading,
    errorComponent: PageError,
});

function SettingsLoading() {
    return (
        <Loading label="Loading the settings">
            <h1 className="page-heading">Settings</h1>
            <section className="card">
                <dl className="detail-list">
                    {['Team name', 'Welcome line'].map(name => (
                        <div key={name}>
                            <dt>{name}</dt>
                            <dd>
                                <Skeleton width="180px" height="24px" />
                            </dd>
                        </div>
                    ))}
                </dl>
                <div className="actions">
                    <Skeleton width="72px" height="38px" />
                </div>
            </section>
            <section className="card">
                <h2 className="card-title">Audit record</h2>
                <SkeletonTable columns={['When', 'Who', 'Role', 'Change']} rows={3} />
            </section>
        </Loading>
    );
}

function SettingsRoute() {
    return (
        <WhenLoaded data={Route.useLoaderData().data} loading={<SettingsLoading />}>
            {loaded => <Settings loaded={loaded} />}
        </WhenLoaded>
    );
}

function Settings({ loaded }: { readonly loaded: Guarded<SettingsView> }) {
    const router = useRouter();
    const [message, setMessage] = useState('');

    if (!loaded.allowed) {
        return (
            <>
                <h1 className="page-heading">Settings</h1>
                <p className="status-message">{loaded.reason}</p>
            </>
        );
    }

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const saved = await saveSettings({
            data: { teamName: String(form.get('teamName') ?? ''), welcome: String(form.get('welcome') ?? '') },
        });
        setMessage(saved.allowed ? 'Saved.' : saved.reason);
        await router.invalidate();
    }

    return (
        <>
            <h1 className="page-heading">Settings</h1>
            <section className="card">
                <form onSubmit={onSubmit}>
                    <dl className="detail-list">
                        <div>
                            <dt>
                                <label htmlFor="teamName">Team name</label>
                            </dt>
                            <dd>
                                <input id="teamName" name="teamName" defaultValue={loaded.view.settings.teamName} maxLength={80} required />
                            </dd>
                        </div>
                        <div>
                            <dt>
                                <label htmlFor="welcome">Welcome line</label>
                            </dt>
                            <dd>
                                <input id="welcome" name="welcome" defaultValue={loaded.view.settings.welcome} maxLength={500} />
                            </dd>
                        </div>
                    </dl>
                    <div className="actions">
                        <button className="btn btn-primary" type="submit">
                            Save
                        </button>
                    </div>
                </form>
                {message === '' ? null : <p className="status-message">{message}</p>}
            </section>
            <section className="card">
                <h2 className="card-title">Audit record</h2>
                {loaded.view.audit.length === 0 ? (
                    <p className="status-message">No changes yet.</p>
                ) : (
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>When</th>
                                <th>Who</th>
                                <th>Role</th>
                                <th>Change</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loaded.view.audit.map(entry => (
                                <tr key={`${entry.at}-${entry.by}-${entry.change}`}>
                                    <td>{entry.at}</td>
                                    <td className="mono">{entry.by}</td>
                                    <td>{entry.role}</td>
                                    <td>{entry.change}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>
        </>
    );
}
