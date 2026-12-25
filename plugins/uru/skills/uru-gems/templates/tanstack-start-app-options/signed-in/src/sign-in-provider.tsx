import { createUruAppRuntimeClient } from '@uru-intelligence/app';
import { UruProvider } from '@uru-intelligence/app/react';
import { useState } from 'react';
import type { ReactNode } from 'react';

export function SignInProvider({ deploymentId, children }: { readonly deploymentId: string; readonly children: ReactNode }) {
    const [uru] = useState(() => createUruAppRuntimeClient({ deploymentId }));
    return <UruProvider client={uru}>{children}</UruProvider>;
}
