export function PageError() {
    return (
        <>
            <h1 className="page-heading">This page could not load</h1>
            <p className="status-message">Your sign-in may have ended. Sign in again, or load the page again.</p>
            <nav className="actions">
                <a className="btn" href="/sign-in">
                    Sign in
                </a>
                <button className="btn" type="button" onClick={() => window.location.reload()}>
                    Try again
                </button>
            </nav>
        </>
    );
}
