import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useState } from 'react';

import { PageError } from '../page-error';
import { Loading, SkeletonTable, WhenLoaded, pageFirst } from '../skeleton';
import { loadPeople, setPersonRole } from '../team.functions';
import type { Guarded, PersonView } from '../team.functions';

export const Route = createFileRoute('/people')({
    loader: () => pageFirst(loadPeople()),
    component: PeopleRoute,
    pendingComponent: PeopleLoading,
    errorComponent: PageError,
});

const ROLE_CHOICES = [
    { key: 'member', label: 'Member' },
    { key: 'lead', label: 'Lead' },
] as const;

const HOW_ROLES_WORK =
    'Give a person the Member or Lead role here. The Gem owner invites people and names Admins in Uru: open this app in the Uru Library and choose Users.';

function PeopleLoading() {
    return (
        <Loading label="Loading the people">
            <h1 className="page-heading">People and roles</h1>
            <p className="page-subtitle">{HOW_ROLES_WORK}</p>
            <section className="card">
                <SkeletonTable columns={['Person', 'Role', 'From', 'Change']} />
            </section>
        </Loading>
    );
}

function PeopleRoute() {
    return (
        <WhenLoaded data={Route.useLoaderData().data} loading={<PeopleLoading />}>
            {loaded => <People loaded={loaded} />}
        </WhenLoaded>
    );
}

function People({ loaded }: { readonly loaded: Guarded<readonly PersonView[]> }) {
    const router = useRouter();
    const [message, setMessage] = useState('');

    if (!loaded.allowed) {
        return (
            <>
                <h1 className="page-heading">People and roles</h1>
                <p className="status-message">{loaded.reason}</p>
            </>
        );
    }

    async function giveRole(person: PersonView, role: 'member' | 'lead') {
        const answer = await setPersonRole({ data: { personId: person.id, role, expectedRole: person.role } });
        setMessage(answer.allowed ? answer.view.message : answer.reason);
        await router.invalidate();
    }

    return (
        <>
            <h1 className="page-heading">People and roles</h1>
            <p className="page-subtitle">{HOW_ROLES_WORK}</p>
            <section className="card">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Person</th>
                            <th>Role</th>
                            <th>From</th>
                            <th>Change</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loaded.view.map(person => (
                            <tr key={person.id}>
                                <td className="mono">{person.id}</td>
                                <td>{person.role ?? 'None'}</td>
                                <td>{person.roleSource}</td>
                                <td>
                                    {person.role === 'admin'
                                        ? 'Set in Uru'
                                        : ROLE_CHOICES.filter(choice => choice.key !== person.role).map(choice => (
                                              <button
                                                  key={choice.key}
                                                  className="btn"
                                                  type="button"
                                                  onClick={() => void giveRole(person, choice.key)}
                                              >
                                                  Make {choice.label}
                                              </button>
                                          ))}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {message === '' ? null : <p className="status-message">{message}</p>}
            </section>
        </>
    );
}
