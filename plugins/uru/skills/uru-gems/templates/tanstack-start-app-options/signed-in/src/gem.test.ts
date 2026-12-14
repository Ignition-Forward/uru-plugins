import { describe, expect, test } from 'bun:test';
import { createFakeGem } from '@uru-intelligence/app/testing';

const uruJson: unknown = JSON.parse(await Bun.file('uru.json').text());

describe('Gem server code', () => {
    test('a signed-in viewer with no given role gets the default role', async () => {
        const gem = createFakeGem(uruJson);
        const viewer = await gem.serverContext().viewer.get();
        expect(viewer.kind).toBe('member');
        expect(viewer.gemRole?.key).toBe('member');
    });
});
