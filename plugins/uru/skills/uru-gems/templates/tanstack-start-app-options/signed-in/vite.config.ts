import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const SIGN_IN_ROUTE = '/src/routes/sign-in.tsx';
const SIGN_IN_PICTURES = 'src/sign-in/';
const STYLE_FILE = /\.(css|woff2?|ttf|otf)$/;
const SIGN_IN_FILE = 'assets/sign-in/[name]-[hash]';
const OTHER_FILE = 'assets/[name]-[hash]';
const BUNDLER_RUNTIME = '\0rolldown/runtime.js';

function signInFiles(): Plugin {
    const needed = new Set<string>();
    return {
        name: 'sign-in-files',
        renderStart() {
            needed.clear();
            needed.add(BUNDLER_RUNTIME);
            const add = (id: string): void => {
                if (needed.has(id)) return;
                needed.add(id);
                this.getModuleInfo(id)?.importedIds.forEach(add);
            };
            for (const id of this.getModuleIds()) {
                if (this.getModuleInfo(id)?.isEntry || id.split('?')[0]?.endsWith(SIGN_IN_ROUTE)) add(id);
            }
        },
        outputOptions(options) {
            const output: typeof options = {
                ...options,
                assetFileNames: asset => {
                    const open = asset.names.some(name => STYLE_FILE.test(name)) || asset.originalFileNames.some(name => name.startsWith(SIGN_IN_PICTURES));
                    return `${open ? SIGN_IN_FILE : OTHER_FILE}[extname]`;
                },
            };
            if (this.environment.name !== 'client') return output;
            return {
                ...output,
                entryFileNames: `${SIGN_IN_FILE}.js`,
                chunkFileNames: chunk => `${chunk.moduleIds.every(id => needed.has(id)) ? SIGN_IN_FILE : OTHER_FILE}.js`,
            };
        },
    };
}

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
        signInFiles(),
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
