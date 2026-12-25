import { createFileRoute } from '@tanstack/react-router';
import { SignIn, useSession } from '@uru-intelligence/app/react';
import signInCss from '@uru-intelligence/app/react/styles.css?url';

import { SignInProvider } from '../sign-in-provider';
import { loadGemAddress } from '../team.functions';

export const Route = createFileRoute('/sign-in')({
    loader: () => loadGemAddress(),
    head: () => ({ links: [{ rel: 'stylesheet', href: signInCss }] }),
    component: SignInRoute,
});

function SignInRoute() {
    const { deploymentId } = Route.useLoaderData();
    return (
        <SignInProvider deploymentId={deploymentId}>
            <h1 className="page-heading">Sign in</h1>
            <p className="page-subtitle">Only people the owner lets in can open this app.</p>
            <SignInStep />
        </SignInProvider>
    );
}

function SignInStep() {
    const { session, error, refetch } = useSession();
    if (session !== null) {
        return session.signedIn ? (
            <a className="btn" href="/">
                Open the app
            </a>
        ) : (
            <SignIn returnPath="/" onSignedIn={() => window.location.assign('/')} />
        );
    }
    if (error === null) return <p className="status-message">Loading the sign-in.</p>;
    return (
        <>
            <p className="status-message">The sign-in could not load.</p>
            <button className="btn" type="button" onClick={() => void refetch()}>
                Try again
            </button>
        </>
    );
}
