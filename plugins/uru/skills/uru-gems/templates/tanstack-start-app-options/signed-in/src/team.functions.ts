import { createServerFn } from '@tanstack/react-start';
import { getRequest, setResponseStatus } from '@tanstack/react-start/server';
import { UruPeopleError, UruViewerError, createUruServerContext } from '@uru-intelligence/app';
import type { UruServerContext } from '@uru-intelligence/app';
import { z } from 'zod';

import {
    ASSIGNABLE_ROLES,
    TEAM_DATASET_ID,
    isAdmin,
    readAudit,
    readSettings,
    roleOf,
    writeAudit,
    writeSettings,
} from './team.server';
import type { AuditEntry, TeamSettings } from './team.server';

declare const process: { env: Record<string, string | undefined> };

function viewerUru(): UruServerContext {
    return createUruServerContext({ ...process.env }, { request: getRequest() });
}

export const loadGemAddress = createServerFn({ method: 'GET' }).handler(async () => ({
    deploymentId: process.env['URU_DEPLOYMENT_ID'] ?? '',
}));

export interface HomeView {
    readonly deploymentId: string;
    readonly role: string;
    readonly admin: boolean;
    readonly settings: TeamSettings;
    readonly rows: ReadonlyArray<Readonly<Record<string, string>>>;
}

export type Guarded<T> = { readonly allowed: true; readonly view: T } | { readonly allowed: false; readonly reason: string };

export interface SettingsView {
    readonly settings: TeamSettings;
    readonly audit: readonly AuditEntry[];
}

export interface PersonView {
    readonly id: string;
    readonly role: string | null;
    readonly roleSource: string;
}

function refused<T>(reason: string): Guarded<T> {
    setResponseStatus(403);
    return { allowed: false, reason };
}

function cellText(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

export const loadHome = createServerFn({ method: 'GET' }).handler(async (): Promise<HomeView> => {
    const uru = viewerUru();
    const viewer = await uru.viewer.get();
    const settings = await readSettings(uru);
    const page = await uru.datasets.queryRows(TEAM_DATASET_ID, { limit: 25, offset: 0 });
    return {
        deploymentId: process.env['URU_DEPLOYMENT_ID'] ?? '',
        role: roleOf(viewer),
        admin: isAdmin(viewer),
        settings,
        rows: page.rows.map(row =>
            Object.fromEntries(Object.entries(row).map(([field, value]) => [field, cellText(value)]))
        ),
    };
});

export const loadSettings = createServerFn({ method: 'GET' }).handler(async (): Promise<Guarded<SettingsView>> => {
    const uru = viewerUru();
    const viewer = await uru.viewer.get();
    if (!isAdmin(viewer)) return refused('Only an Admin can open the settings.');
    return { allowed: true, view: { settings: await readSettings(uru), audit: await readAudit(uru, 20) } };
});

const settingsInput = z.object({
    teamName: z.string().trim().min(1).max(80),
    welcome: z.string().trim().max(500),
});

export const saveSettings = createServerFn({ method: 'POST' })
    .validator(settingsInput)
    .handler(async ({ data }): Promise<Guarded<TeamSettings>> => {
        const uru = viewerUru();
        const viewer = await uru.viewer.get();
        if (!isAdmin(viewer)) return refused('Only an Admin can change the settings.');
        await writeSettings(uru, data);
        await writeAudit(uru, viewer, `Changed the settings: team name "${data.teamName}".`);
        return { allowed: true, view: data };
    });

export const loadPeople = createServerFn({ method: 'GET' }).handler(async (): Promise<Guarded<readonly PersonView[]>> => {
    const uru = viewerUru();
    const viewer = await uru.viewer.get();
    if (!isAdmin(viewer)) return refused('Only an Admin can see the people of this app.');
    const people: PersonView[] = [];
    let cursor: string | null = null;
    do {
        const page = await uru.people.list(cursor === null ? { limit: 200 } : { limit: 200, cursor });
        for (const person of page.people) people.push({ id: person.id, role: person.role, roleSource: person.roleSource });
        cursor = page.nextCursor;
    } while (cursor !== null);
    return { allowed: true, view: people };
});

const roleInput = z.object({
    personId: z.string().min(1).max(200),
    role: z.enum(ASSIGNABLE_ROLES),
    expectedRole: z.string().nullable(),
});

export const setPersonRole = createServerFn({ method: 'POST' })
    .validator(roleInput)
    .handler(async ({ data }): Promise<Guarded<{ readonly message: string }>> => {
        const uru = viewerUru();
        const viewer = await uru.viewer.get();
        if (!isAdmin(viewer)) return refused('Only an Admin can change roles.');
        try {
            await uru.people.setRole(data.personId, data.role, { expectedRole: data.expectedRole });
        } catch (error) {
            if (error instanceof UruPeopleError || error instanceof UruViewerError) {
                return { allowed: true, view: { message: error.message } };
            }
            throw error;
        }
        await writeAudit(uru, viewer, `Gave person ${data.personId} the role ${data.role}.`);
        return { allowed: true, view: { message: 'Role changed.' } };
    });
