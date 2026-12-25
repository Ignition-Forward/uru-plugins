import { Suspense, use } from 'react';
import type { ReactNode } from 'react';

const WIDTHS = ['72%', '48%', '64%', '56%', '80%'] as const;

/** A loader's data, or on the server the promise of it, so that the page is sent before the data is there. */
export async function pageFirst<T>(data: Promise<T>): Promise<{ readonly data: T | Promise<T> }> {
    return { data: typeof window === 'undefined' ? data : await data };
}

export function WhenLoaded<T>(props: {
    readonly data: T | Promise<T>;
    readonly loading: ReactNode;
    readonly children: (data: T) => ReactNode;
}) {
    return (
        <Suspense fallback={props.loading}>
            <Loaded data={props.data}>{props.children}</Loaded>
        </Suspense>
    );
}

function Loaded<T>(props: { readonly data: T | Promise<T>; readonly children: (data: T) => ReactNode }) {
    return props.children(props.data instanceof Promise ? use(props.data) : props.data);
}

export function Loading({ label, children }: { readonly label: string; readonly children: ReactNode }) {
    return (
        <>
            <p className="visually-hidden" role="status">
                {label}
            </p>
            {children}
        </>
    );
}

export function Skeleton({ width, height }: { readonly width: string; readonly height?: string }) {
    return <span className="skeleton" style={{ width, height }} aria-hidden="true" />;
}

export function SkeletonStats({ labels }: { readonly labels: readonly string[] }) {
    return (
        <div className="stat-row">
            {labels.map(label => (
                <div className="stat" key={label}>
                    <p className="stat-label">{label}</p>
                    <p className="stat-value">
                        <Skeleton width="60%" />
                    </p>
                </div>
            ))}
        </div>
    );
}

export function SkeletonTable({ columns, rows = 6 }: { readonly columns: readonly string[] | number; readonly rows?: number }) {
    const heads = typeof columns === 'number' ? Array.from({ length: columns }, () => null) : columns;
    return (
        <table className="data-table">
            <thead>
                <tr>
                    {heads.map((head, column) => (
                        <th key={head ?? column}>{head ?? <Skeleton width="50%" />}</th>
                    ))}
                </tr>
            </thead>
            <tbody aria-hidden="true">
                {Array.from({ length: rows }, (_, row) => (
                    <tr key={row}>
                        {heads.map((head, column) => (
                            <td key={head ?? column}>
                                <Skeleton width={WIDTHS[(row + column) % WIDTHS.length] ?? '60%'} />
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export function PageLoading() {
    return (
        <Loading label="Loading the page">
            <h1 className="page-heading">
                <Skeleton width="40%" />
            </h1>
            <p className="page-subtitle">
                <Skeleton width="65%" />
            </p>
            <section className="card">
                <SkeletonTable columns={4} />
            </section>
        </Loading>
    );
}
