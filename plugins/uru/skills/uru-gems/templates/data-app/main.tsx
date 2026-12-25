import React from 'react';
import { createRoot } from 'react-dom/client';

import gemValues from './gem.values.json';

const DATASET_ID = '00000000-0000-4000-8000-00000000da7a';

type AppValues = {
    readonly app_name: string;
    readonly intro: string;
    readonly brand_color: string;
};

type DatasetRow = {
    readonly id?: unknown;
    readonly fields?: Record<string, unknown>;
    readonly [key: string]: unknown;
};

type DatasetHook = {
    readonly rows: readonly DatasetRow[];
    readonly total: number;
    readonly loading: boolean;
    readonly error: unknown;
    readonly refetch: () => void;
    readonly upsert: (rows: readonly Record<string, unknown>[]) => Promise<unknown>;
};

declare global {
    interface Window {
        UruSDK: {
            useDataset: (datasetId: string, options: { readonly limit: number; readonly offset: number }) => DatasetHook;
        };
    }
}

const DEFAULTS: AppValues = {
    app_name: 'Your data app',
    intro: 'Track your items in one place. Add a row below.',
    brand_color: '#0f766e',
};

const SKELETON_CSS = `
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
`;

const STATUSES = ['To do', 'Doing', 'Done'];

function readValues(): AppValues {
    const saved: Record<string, unknown> = gemValues.values;
    const text = (key: keyof AppValues) => {
        const value = saved[key];
        return typeof value === 'string' && value.trim() !== '' ? value : DEFAULTS[key];
    };
    return {
        app_name: text('app_name'),
        intro: text('intro'),
        brand_color: /^#[0-9a-fA-F]{6}$/.test(text('brand_color')) ? text('brand_color') : DEFAULTS.brand_color,
    };
}

function fieldsOf(row: DatasetRow): Record<string, unknown> {
    return row.fields !== undefined && typeof row.fields === 'object' && row.fields !== null ? row.fields : row;
}

function textOf(value: unknown) {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function errorText(error: unknown) {
    if (error instanceof Error) return error.message;
    return typeof error === 'string' ? error : 'The data could not load.';
}

function App() {
    const app = readValues();
    const dataset = window.UruSDK.useDataset(DATASET_ID, { limit: 100, offset: 0 });
    const rows = dataset.rows.map((row, index) => ({ key: textOf(row.id) || `new-${index}`, fields: fieldsOf(row) }));
    const waiting = dataset.loading && rows.length === 0;
    const known = !waiting && (rows.length > 0 || !dataset.error);
    const total = rows.reduce((sum, row) => sum + (Number(row.fields['Amount']) || 0), 0);
    const done = rows.filter(row => row.fields['Status'] === 'Done').length;
    const shown = dataset.total > rows.length ? ` (first ${rows.length})` : '';
    const brand = { backgroundColor: app.brand_color };

    return (
        <main className="min-h-screen bg-zinc-50 text-zinc-900">
            <style>{SKELETON_CSS}</style>
            <header data-uru-part="app_name" className="text-white" style={brand}>
                <div className="mx-auto max-w-5xl px-6 py-8">
                    <h1 className="text-3xl font-semibold">{app.app_name}</h1>
                    <p className="mt-2 text-white/80">{app.intro}</p>
                </div>
            </header>

            <section data-uru-part="totals" className="mx-auto grid max-w-5xl gap-4 px-6 py-6 sm:grid-cols-3">
                <Stat label="Items" waiting={waiting} value={known ? String(dataset.total) : '—'} />
                <Stat label={`Done${shown}`} waiting={waiting} value={known ? String(done) : '—'} />
                <Stat label={`Total amount${shown}`} waiting={waiting} value={known ? total.toLocaleString() : '—'} />
            </section>

            <section data-uru-part="add_item" className="mx-auto max-w-5xl px-6">
                <AddRow brand={brand} save={dataset.upsert} />
            </section>

            <section data-uru-part="items" className="mx-auto max-w-5xl px-6 py-6">
                {waiting ? (
                    <ItemsLoading />
                ) : dataset.error ? (
                    <div role="alert" className="flex items-center gap-3 text-sm text-red-600">
                        {errorText(dataset.error)}
                        <button
                            type="button"
                            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900"
                            onClick={() => dataset.refetch()}
                        >
                            Try again
                        </button>
                    </div>
                ) : rows.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
                        No items yet. Add the first one above.
                    </p>
                ) : (
                    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
                        <table className="w-full text-left text-sm">
                            <ItemsHead />
                            <tbody className="divide-y divide-zinc-100">
                                {rows.map(row => (
                                    <tr key={row.key}>
                                        <td className="px-4 py-3 font-medium">{textOf(row.fields['Name'])}</td>
                                        <td className="px-4 py-3">{textOf(row.fields['Status'])}</td>
                                        <td className="px-4 py-3 text-right tabular-nums">{textOf(row.fields['Amount'])}</td>
                                        <td className="px-4 py-3">{textOf(row.fields['Due'])}</td>
                                        <td className="px-4 py-3 text-zinc-600">{textOf(row.fields['Notes'])}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}

function Skeleton(props: { readonly width: string }) {
    return <span aria-hidden="true" className="skeleton" style={{ width: props.width }} />;
}

function ItemsHead() {
    return (
        <thead className="bg-zinc-100 text-xs uppercase text-zinc-500">
            <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Notes</th>
            </tr>
        </thead>
    );
}

function ItemsLoading() {
    return (
        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <p role="status" className="sr-only">
                Loading the items
            </p>
            <table className="w-full text-left text-sm">
                <ItemsHead />
                <tbody aria-hidden="true" className="divide-y divide-zinc-100">
                    {['80%', '60%', '70%', '50%', '75%', '65%'].map(width => (
                        <tr key={width}>
                            <td className="px-4 py-3">
                                <Skeleton width={width} />
                            </td>
                            <td className="px-4 py-3">
                                <Skeleton width="70%" />
                            </td>
                            <td className="px-4 py-3 text-right">
                                <Skeleton width="50%" />
                            </td>
                            <td className="px-4 py-3">
                                <Skeleton width="60%" />
                            </td>
                            <td className="px-4 py-3">
                                <Skeleton width={width} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Stat(props: { readonly label: string; readonly value: string; readonly waiting: boolean }) {
    return (
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-xs uppercase text-zinc-500">{props.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{props.waiting ? <Skeleton width="60%" /> : props.value}</p>
        </div>
    );
}

function AddRow(props: {
    readonly brand: { readonly backgroundColor: string };
    readonly save: DatasetHook['upsert'];
}) {
    const [name, setName] = React.useState('');
    const [status, setStatus] = React.useState(STATUSES[0] ?? 'To do');
    const [amount, setAmount] = React.useState('');
    const [due, setDue] = React.useState('');
    const [notes, setNotes] = React.useState('');
    const [problem, setProblem] = React.useState('');
    const [saving, setSaving] = React.useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (name.trim() === '') {
            setProblem('Give the item a name.');
            return;
        }
        setSaving(true);
        setProblem('');
        try {
            await props.save([
                {
                    Name: name.trim(),
                    Status: status,
                    Amount: amount.trim() === '' ? null : Number(amount),
                    Due: due === '' ? null : due,
                    Notes: notes.trim() === '' ? null : notes.trim(),
                },
            ]);
            setName('');
            setAmount('');
            setDue('');
            setNotes('');
        } catch (error) {
            setProblem(errorText(error));
        } finally {
            setSaving(false);
        }
    }

    const input = 'rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm';
    return (
        <form onSubmit={submit} className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-6">
            <input className={`${input} sm:col-span-2`} placeholder="Name" value={name} onChange={event => setName(event.target.value)} />
            <select className={input} value={status} onChange={event => setStatus(event.target.value)}>
                {STATUSES.map(option => (
                    <option key={option}>{option}</option>
                ))}
            </select>
            <input className={input} type="number" step="any" placeholder="Amount" value={amount} onChange={event => setAmount(event.target.value)} />
            <input className={input} type="date" value={due} onChange={event => setDue(event.target.value)} />
            <button type="submit" disabled={saving} className="rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-60" style={props.brand}>
                {saving ? 'Saving…' : 'Add'}
            </button>
            <input className={`${input} sm:col-span-6`} placeholder="Notes" value={notes} onChange={event => setNotes(event.target.value)} />
            {problem === '' ? null : <p className="text-sm text-red-600 sm:col-span-6">{problem}</p>}
        </form>
    );
}

createRoot(document.getElementById('root')!).render(<App />);
