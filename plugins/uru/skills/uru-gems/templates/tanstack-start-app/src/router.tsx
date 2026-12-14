import { createRouter as createTanStackRouter, type Router } from '@tanstack/react-router';

import { routeTree } from './routeTree.gen';

export function getRouter(): Router<typeof routeTree> {
    return createTanStackRouter({
        routeTree,
        scrollRestoration: true,
    });
}
