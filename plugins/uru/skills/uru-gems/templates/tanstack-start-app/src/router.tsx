import { createRouter as createTanStackRouter, type Router } from '@tanstack/react-router';

import { routeTree } from './routeTree.gen';
import { PageLoading } from './skeleton';

export function getRouter(): Router<typeof routeTree> {
    return createTanStackRouter({
        routeTree,
        scrollRestoration: true,
        defaultPendingComponent: PageLoading,
        defaultPendingMs: 150,
        defaultPendingMinMs: 300,
    });
}
