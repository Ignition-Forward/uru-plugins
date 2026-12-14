import { createCsrfMiddleware, createStart } from '@tanstack/react-start';

const csrfMiddleware = createCsrfMiddleware({
    filter: (ctx: { handlerType: string }) => ctx.handlerType === 'serverFn',
});

export const startInstance = createStart(() => ({
    requestMiddleware: [csrfMiddleware],
}));
