import { describe, expect, test } from 'bun:test';
import { createFakeGem } from '@uru-intelligence/app/testing';

const uruJson: unknown = JSON.parse(await Bun.file('uru.json').text());

describe('Gem server code', () => {
    test('reads the signed-in viewer', async () => {
        const gem = createFakeGem(uruJson);
        const viewer = await gem.serverContext().viewer.get();
        expect(viewer.kind).toBe('member');
        expect(viewer.gemRole).toBeNull();
    });

    test('cannot use storage until uru.json sets storage to true', async () => {
        const gem = createFakeGem(uruJson);
        await expect(gem.serverContext().storage.put('note', 'hi', { shared: true })).rejects.toThrow();
        expect(gem.runtime.writes).toEqual([]);
    });
});
