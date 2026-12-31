# Alexander's fork of bb-sidebar

Branch `alexander/v0.3` = an upstream release (yusuf8834/bb-sidebar, now v0.3.30) plus the features
below. The older branch `alexander/main` is the same fork on 0.2. Remote `fork` is Alexander's
GitHub; never push to `origin`, the author's repository.

## Features and the tests that guard them

`scripts/update-from-upstream.sh` runs `npm run check`; a red test stops the update.

| Feature | Code | Guarding tests |
|---|---|---|
| Recent children: finished child threads stay in a card's collapsed list (24 hours, up to 5; "+5 more" is remembered per parent; Settings > Child threads). Working, waiting, failed and unread children are never limited | `src/RecentChildren.tsx` | `src/RecentChildren.test.ts`, `src/ThreadInbox.recent-children.test.tsx` |
| Archived shelf with dates and restore; Archive button on Settled rows; archive-all in the Settled header and in Settings > Archiving | `src/ArchiveShelf.tsx`, `src/ArchivingSettings.tsx`, `src/server-archive.ts` | `src/ThreadInbox.archive.test.tsx`, `src/server.fork.test.ts` |
| Dev-pipeline models per project: gear beside the project picker (all projects = defaults) and on project headers, "Models…" in the project menu. Data lives in the `model-routing` plugin (`~/Documents/Apps/bb-plugin-model-routing`) | `src/ProjectModelsDialog.tsx` | `src/ProjectModelsDialog.test.tsx` |

Not carried over from 0.2: the parent and children chips in the thread header, which the author removed.

## Database

The fork's columns `child_recent_hours` and `child_recent_limit` hold two places in the migration
list in `src/server.ts`, before upstream's `settings_json`. Never move or edit them. Because of them:

- a database from the fork does not open in upstream 0.3, and the reverse; going back to upstream
  needs a database backup from before the fork's install, or a fresh one;
- upstream's new migrations go after all existing ones, so merging them is safe.

Upstream's fixture `sidebar-json-e77d70b.sqlite` is therefore tested only as a refusal.

## Updating and rolling back

`prepare` in `package.json` skips lefthook outside git, because a frozen release has no `.git`.

Installed into BB as a frozen release (`~/.bb/plugin-releases/bb-sidebar/<sha>`) through Git-Local
`00-core/bb-plugins/release-plugin.sh`, never from this checkout, so it does not update by itself.
New upstream versions: `scripts/update-from-upstream.sh` (`--dry-run` only rebases and tests).
Roll back with `release-plugin.sh --rollback bb-sidebar <old-sha>`. A rollback from 0.3 to 0.2 also
needs the database backup made before the install.
