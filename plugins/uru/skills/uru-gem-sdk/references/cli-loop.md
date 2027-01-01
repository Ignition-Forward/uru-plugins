# CLI loop

## Contents

- [Sign in](#sign-in)
- [Link a folder to a Gem](#link-a-folder-to-a-gem)
- [Pull, change, push](#pull-change-push)
- [Compile and save a Version](#compile-and-save-a-version)
- [Publish and roll back](#publish-and-roll-back)
- [Secrets and local values](#secrets-and-local-values)
- [Logs, runs, and status](#logs-runs-and-status)
- [CI and scripts](#ci-and-scripts)

Every `uru` command calls the same platform operation as Uru's tools and
screens, with the same access and refusals. `uru --help` lists the commands,
and `uru <command> --help` shows one. Add `--json` for output a program reads.

## Sign in

- `uru login` opens the browser and stores a renewable credential in the OS
  keychain. `uru login --device` prints a code URL for a machine with no
  browser.
- One sign-in serves every workspace. A command takes its workspace from
  `--workspace`, then `URU_WORKSPACE_ID`, then the folder link
  (`.uru/project.json`), then the default that `uru switch` saves.
- `uru auth status` shows who is signed in and where the credential lives. It
  never prints a token. `uru doctor` checks sign-in, workspace and link state.
- With `--no-input` a command exits with code 4 instead of opening a browser.

## Link a folder to a Gem

- `uru gems list` lists the Gems you can open in the workspace, with each
  Library path. `--json` gives the rows.
- `uru link --workspace <id> --path 'library/<folder>/<name>.gem'` writes
  `.uru/project.json` with the workspace, the Gem id and the Library path.
  `uru link --verify` checks that the Gem still exists. `uru unlink` removes
  the link.
- `uru init 'library/<folder>/<name>.gem'` makes a new Gem.
- In a linked folder, the Gem path argument of each command is optional.
- Commit `.uru/project.json` if the team shares the repository. It holds no
  credentials.

## Pull, change, push

- `uru pull` downloads the Gem's Current source into the folder and writes
  `.uru/source-lock.json`. It refuses to overwrite changed local files unless
  you pass `--force`.
- `uru status` compares local files, the lock and the Gem's Current source.
  `uru diff` shows the changes.
- `uru push` uploads local source with compare-and-set against the lock. When
  Current moved since your pull, it refuses. Pull, join the other change,
  and push again. Generated folders, `node_modules`, version control files
  and local env files are not sent. With no changed file it sends
  nothing, and `--force` still sends.
- A Gem with a Git source refuses `uru push`. Change the repository instead
  ([Git source](git-source.md)).

## Compile and save a Version

- `uru gems validate --wait` compiles Current without saving anything.
  `uru gems build --wait` makes a Build. Each prints why a failed compile
  failed and one next step. Read the warnings of a build that succeeded too.
- `uru gems versions save --message "..."` saves one Version with its Build.
  `uru gems versions list`, `show <n>` and `diff <a> <b>` read Versions.
- `uru gems versions preview <n>` opens a private preview of one Version.
  Shares do not change.
- `uru deploy` saves a Version and makes its hosted Release. It moves no
  Share.

## Publish and roll back

- `uru publish --version <n>` moves the Shares and jobs that follow the Gem to
  Version `n`. This is the step people see. Ask the person first unless they
  asked you to publish.
- `uru rollback <n>` publishes the older Version `n`. With no `n`, it
  publishes the Version published before the current one and prints which.
- `uru open` prints a Share URL of the Gem.

## Secrets and local values

- `uru secrets put <name> --value-stdin` (or `--value-file <path>`) stores a
  secret. A secret has a live value (the published Gem) and an optional test
  value (`--test`, for previews). `uru secrets ls` lists names; values are
  write-only. `uru secrets rm <name> --yes` removes one. `uru secrets import
  < .env.production` (or `--env-file <path>`, `--test` for test values) stores
  many NAME=VALUE lines at once and never prints a value.
- `uru env pull` writes each secret's test value to `.env.uru.local` (owners
  and editors). Live values never leave Uru. Keep that file out of Git.
- `uru env run -- <command>` runs a local command with those values and hides
  them in its output.

## Run on your computer

- `uru dev` runs the Gem's own dev script on your computer. Its server code
  calls the Gem's newest ready preview on Uru, so workspace tables are the
  preview's test tables, and a Dataset bound to the Gem is the preview's own
  copy: up to 1,000 of the newest live rows. A write changes no live row.
  Uru sends no emails or notices, and holds a call that would change data in
  a connected account (`preview_change_held`) until the person who added the
  account runs `uru gems bindings preset --role <role> --preview-changes`.
  Start a
  preview first
  (`uru gems versions preview <gem> <version>`) and run `uru env pull` for test
  secret values. Pass your own command after `--`.
  Keep test values in `.env.uru.local`, not `.dev.vars`: `uru dev` stops
  when the folder has a `.dev.vars` file, because Wrangler then ignores the
  values `uru dev` gives the dev server.
- Open the address `uru dev` prints, not the dev server's own port. The page's
  server function calls run in your dev server, as you (`caller.kind`
  `member`). Set `--app-port` when the dev server does not use Vite's 5173.
- `uru dev --as ana@example.com` runs the page as a person of the Gem's own
  sign-in (`app_user`, with `uru.viewer` answering that address);
  `--as anonymous` as a visitor. Try the Gem's own roles this way.
- `uru dev --run-job <name> --input-json '{...}'` starts one job run on the
  preview. Saving a file never starts a job.

## Logs, runs, and status

- `uru logs --follow` streams the Gem's runtime logs. Filter with
  `--request-id`, `--run`, `--release`, `--since`, `--until` and `--level`.
  `--since` and `--until` take `now`, a time ago (`15m`, `2h`, `7d`) or an
  ISO time.
- `uru logs --query "timeout db"` reads only the lines whose message holds
  every word, without case. Page the matches with `--cursor`. It does not take
  `--follow`.
- `uru gems runs list` and `uru gems runs show <id>` read runs of jobs and
  calls.
- `uru gems status` reads deployment status, checks and recent logs.
- `uru gems build-steps` reads the build step log: each save, build wait,
  publish wait and failed step. Uru keeps each step for 90 days after it
  ends.

## CI and scripts

Uru API keys are retired. If the job has an approved token, the person keeps it
in the CI secret `URU_TOKEN`. Never copy a session from `uru login` into CI, and
never read it from the keychain or the config file: it acts as that person in
every workspace. If there is no approved token, tell the person that the job
cannot sign in to Uru. The CLI does not renew `URU_TOKEN`, so the job fails when
the token ends:

```bash
export URU_TOKEN=<approved-token>
export URU_WORKSPACE_ID=<workspace-id>
uru --no-input doctor --json
```

Exit codes: 0 done, 1 failed, 2 cancelled, 3 conflict (another change came
first), 4 sign in again, 5 not found, 6 forbidden or refused by a rule,
7 invalid input.
