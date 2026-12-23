import React from 'react';
import { createRoot } from 'react-dom/client';

import gemValues from './gem.values.json';

type SiteValues = {
    readonly site_name: string;
    readonly tagline: string;
    readonly about: string;
    readonly brand_color: string;
    readonly cta_label: string;
};

const DEFAULTS: SiteValues = {
    site_name: 'Your name',
    tagline: 'Say in one line what you do and who it is for.',
    about: 'Use this space for a short story: what you offer, how you work and why people choose you.',
    brand_color: '#2563eb',
    cta_label: 'Get in touch',
};

function readValues(): SiteValues {
    const saved: Record<string, unknown> = gemValues.values;
    const text = (key: keyof SiteValues) => {
        const value = saved[key];
        return typeof value === 'string' && value.trim() !== '' ? value : DEFAULTS[key];
    };
    return {
        site_name: text('site_name'),
        tagline: text('tagline'),
        about: text('about'),
        brand_color: /^#[0-9a-fA-F]{6}$/.test(text('brand_color')) ? text('brand_color') : DEFAULTS.brand_color,
        cta_label: text('cta_label'),
    };
}

const FEATURES = [
    { title: 'What you offer', body: 'Name your main service or product and the result people get from it.' },
    { title: 'How it works', body: 'Show the few steps from first contact to a finished job.' },
    { title: 'Why choose you', body: 'Give one clear reason: experience, speed, price or care.' },
];

function App() {
    const site = readValues();
    const brand = { backgroundColor: site.brand_color };
    return (
        <div className="min-h-screen bg-white text-zinc-900">
            <header data-uru-part="site_name" className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
                <span className="text-lg font-semibold">{site.site_name}</span>
                <a href="#contact" className="rounded-md px-4 py-2 text-sm font-medium text-white" style={brand}>
                    {site.cta_label}
                </a>
            </header>

            <section data-uru-part="tagline" className="mx-auto max-w-5xl px-6 py-20">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">{site.site_name}</h1>
                <p className="mt-4 max-w-2xl text-lg text-zinc-600">{site.tagline}</p>
                <a href="#contact" className="mt-8 inline-block rounded-md px-5 py-3 font-medium text-white" style={brand}>
                    {site.cta_label}
                </a>
            </section>

            <section data-uru-part="features" className="bg-zinc-50">
                <div className="mx-auto grid max-w-5xl gap-6 px-6 py-16 sm:grid-cols-3">
                    {FEATURES.map(feature => (
                        <article key={feature.title} className="rounded-lg border border-zinc-200 bg-white p-6">
                            <div className="h-1 w-10 rounded" style={brand} />
                            <h2 className="mt-4 font-semibold">{feature.title}</h2>
                            <p className="mt-2 text-sm text-zinc-600">{feature.body}</p>
                        </article>
                    ))}
                </div>
            </section>

            <section data-uru-part="about" className="mx-auto max-w-5xl px-6 py-16">
                <h2 className="text-2xl font-semibold">About</h2>
                <p className="mt-4 max-w-3xl whitespace-pre-line text-zinc-700">{site.about}</p>
            </section>

            <section id="contact" data-uru-part="contact" className="border-t border-zinc-200">
                <div className="mx-auto max-w-5xl px-6 py-16">
                    <h2 className="text-2xl font-semibold">{site.cta_label}</h2>
                    <p className="mt-2 text-zinc-600">Tell people how to reach you: an email address, a phone number or a booking link.</p>
                </div>
            </section>

            <footer className="mx-auto max-w-5xl px-6 py-8 text-sm text-zinc-500">{site.site_name}</footer>
        </div>
    );
}

createRoot(document.getElementById('root')!).render(<App />);
