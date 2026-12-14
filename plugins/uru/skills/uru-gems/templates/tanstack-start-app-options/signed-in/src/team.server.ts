import type { UruServerContext, UruViewer } from '@uru-intelligence/app';

export const TEAM_DATASET_ID = 'REPLACE_WITH_TEAM_DATASET_ID';
export const ADMIN_ROLE = 'admin';
export const ASSIGNABLE_ROLES = ['member', 'lead'] as const;

const SETTINGS_KEY = 'settings';
const AUDIT_PREFIX = 'audit/';

export interface TeamSettings {
    readonly teamName: string;
    readonly welcome: string;
}

export interface AuditEntry {
    readonly at: string;
    readonly by: string;
    readonly role: string;
    readonly change: string;
}

const DEFAULT_SETTINGS: TeamSettings = { teamName: 'Our team', welcome: '' };

export function roleOf(viewer: UruViewer): string {
    return viewer.gemRole?.key ?? 'full';
}

export function isAdmin(viewer: UruViewer): boolean {
    return viewer.gemRole === null || viewer.gemRole.key === ADMIN_ROLE;
}

export async function readSettings(uru: UruServerContext): Promise<TeamSettings> {
    const stored = await uru.storage.get(SETTINGS_KEY, { shared: true });
    if (!stored.found || typeof stored.value !== 'object' || stored.value === null || Array.isArray(stored.value)) {
        return DEFAULT_SETTINGS;
    }
    const value = stored.value as Record<string, unknown>;
    return {
        teamName: typeof value['teamName'] === 'string' ? value['teamName'] : DEFAULT_SETTINGS.teamName,
        welcome: typeof value['welcome'] === 'string' ? value['welcome'] : DEFAULT_SETTINGS.welcome,
    };
}

export async function writeSettings(uru: UruServerContext, settings: TeamSettings): Promise<void> {
    await uru.storage.put(SETTINGS_KEY, { ...settings }, { shared: true });
}

export async function writeAudit(uru: UruServerContext, viewer: UruViewer, change: string): Promise<void> {
    const now = Date.now();
    const entry: AuditEntry = { at: new Date(now).toISOString(), by: viewer.id ?? 'anonymous', role: roleOf(viewer), change };
    const newestFirst = String(Number.MAX_SAFE_INTEGER - now).padStart(16, '0');
    await uru.storage.put(`${AUDIT_PREFIX}${newestFirst}/${crypto.randomUUID()}`, { ...entry }, { shared: true });
}

export async function readAudit(uru: UruServerContext, limit: number): Promise<AuditEntry[]> {
    const page = await uru.storage.list({ prefix: AUDIT_PREFIX, limit, shared: true });
    const keys = [...page.keys].sort();
    const entries: AuditEntry[] = [];
    for (const key of keys) {
        const stored = await uru.storage.get(key, { shared: true });
        if (stored.found && typeof stored.value === 'object' && stored.value !== null && !Array.isArray(stored.value)) {
            const value = stored.value as Record<string, unknown>;
            entries.push({
                at: String(value['at'] ?? ''),
                by: String(value['by'] ?? ''),
                role: String(value['role'] ?? ''),
                change: String(value['change'] ?? ''),
            });
        }
    }
    return entries;
}
