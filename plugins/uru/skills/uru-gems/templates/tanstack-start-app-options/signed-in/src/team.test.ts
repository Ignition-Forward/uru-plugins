import { describe, expect, test } from 'bun:test';
import { createFakeGem } from '@uru-intelligence/app/testing';

import { TEAM_DATASET_ID, isAdmin, readAudit, readSettings, writeAudit, writeSettings } from './team.server';

const uruJson: unknown = JSON.parse(await Bun.file('uru.json').text());

describe('team roles', () => {
    test('an Admin changes the settings and the audit record names the change', async () => {
        const gem = createFakeGem(uruJson);
        gem.signIn({ role: 'admin', id: 'gv_admin' });
        const uru = gem.serverContext();
        const viewer = await uru.viewer.get();
        expect(isAdmin(viewer)).toBe(true);

        await writeSettings(uru, { teamName: 'Ops', welcome: 'Hi' });
        await writeAudit(uru, viewer, 'Changed the settings.');

        expect(await readSettings(uru)).toEqual({ teamName: 'Ops', welcome: 'Hi' });
        expect((await readAudit(uru, 20)).map(entry => [entry.by, entry.role, entry.change])).toEqual([
            ['gv_admin', 'admin', 'Changed the settings.'],
        ]);
    });

    test('Uru refuses a settings write from a Member, even when Gem code skips the check', async () => {
        const gem = createFakeGem(uruJson);
        gem.signIn({ role: 'member' });
        const uru = gem.serverContext();
        expect(isAdmin(await uru.viewer.get())).toBe(false);

        await expect(writeSettings(uru, { teamName: 'Ops', welcome: '' })).rejects.toThrow();
        expect(gem.runtime.writes).toEqual([]);
    });

    test('a Member reads the team rows and a Lead writes them', async () => {
        const gem = createFakeGem(uruJson);
        gem.signIn({ role: 'member' });
        await expect(gem.serverContext().datasets.insertRows(TEAM_DATASET_ID, [{ name: 'Ada' }])).rejects.toThrow();

        gem.signIn({ role: 'lead' });
        await gem.serverContext().datasets.insertRows(TEAM_DATASET_ID, [{ name: 'Ada' }]);
        expect(gem.runtime.writes.map(write => write.kind)).toEqual(['data_upsert']);
    });
});
