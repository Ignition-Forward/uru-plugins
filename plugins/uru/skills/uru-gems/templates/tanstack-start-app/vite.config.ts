import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        cloudflare({ viteEnvironment: { name: 'ssr' } }),
        tanstackStart({
            prerender: {
                enabled: true,
                autoStaticPathsDiscovery: false,
                crawlLinks: false,
                failOnError: true,
            },
            pages: [
                {
                    path: '/report',
                    prerender: { enabled: true, outputPath: '/report/index.html' },
                },
            ],
        }),
        viteReact(),
    ],
    environments: {
        ssr: {
            build: {
                rollupOptions: {
                    output: {
                        inlineDynamicImports: true,
                    },
                },
            },
        },
    },
});
