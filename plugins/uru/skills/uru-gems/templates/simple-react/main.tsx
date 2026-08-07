import React from 'react';
import { createRoot } from 'react-dom/client';

// Starters are intentionally unbound. Add an approved immutable dataset UUID
// to uru.json and this constant before enabling the dataset view.
const DATASET_UUID = '';

function App() {
    if (DATASET_UUID === '') {
        return (
            <main className="min-h-screen bg-zinc-50 p-6 text-zinc-950">
                <section className="mx-auto max-w-5xl">
                    <h1 className="text-2xl font-semibold">Dataset Dashboard</h1>
                    <p className="mt-1 text-sm text-zinc-600">
                        Add an approved immutable dataset UUID to uru.json before
                        enabling this view.
                    </p>
                </section>
            </main>
        );
    }

    return <DatasetDashboard />;
}

function DatasetDashboard() {
    const dataset = window.UruSDK.useDataset(DATASET_UUID, {
        limit: 25,
        offset: 0,
    });

    if (dataset.loading) {
        return <main className="p-6 text-sm text-zinc-500">Loading…</main>;
    }

    if (dataset.error) {
        return (
            <main className="p-6 text-sm text-red-600">
                {dataset.error.message || 'Unable to load dataset.'}
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-zinc-50 p-6 text-zinc-950">
            <section className="mx-auto max-w-5xl">
                <h1 className="text-2xl font-semibold">Dataset Dashboard</h1>
                <p className="mt-1 text-sm text-zinc-600">
                    Server-side dataset access with explicit source intent.
                </p>
                <div className="mt-6 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-zinc-100 text-xs uppercase text-zinc-500">
                            <tr>
                                <th className="px-4 py-3">Row</th>
                                <th className="px-4 py-3">Value</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {dataset.rows.map(row => (
                                <tr key={String(row.id)}>
                                    <td className="px-4 py-3 font-mono">
                                        {String(row.id)}
                                    </td>
                                    <td className="px-4 py-3">{JSON.stringify(row)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </main>
    );
}

createRoot(document.getElementById('root')!).render(<App />);
