import { describe, expect, test } from 'bun:test';
import { createFakeGem } from '@uru-intelligence/app/testing';

import { TEAM_DATASET_ID } from './team.server';

const uruJson: unknown = JSON.parse(await Bun.file('uru.json').text());

describe('Gem server code', () => {
    test('a signed-in viewer with no given role gets the default role', async () => {
        const gem = createFakeGem(uruJson);
        const viewer = await gem.serverContext().viewer.get();
        expect(viewer.kind).toBe('member');
        expect(viewer.gemRole?.key).toBe('member');
    });

    test('a visitor who is not signed in reads no team row, and only the sign-in page is public', async () => {
        const gem = createFakeGem(uruJson);
        gem.signOut();
        await expect(gem.serverContext().datasets.queryRows(TEAM_DATASET_ID, { limit: 1, offset: 0 })).rejects.toThrow();
        expect(uruJson).toMatchObject({
            auth: { providers: ['email_code', 'uru_account'], signInPath: '/sign-in', publicPaths: ['/sign-in'], signInFiles: ['/assets/sign-in/*'] },
        });
    });
});
