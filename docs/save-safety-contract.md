# Our Slice — Save safety contract

This document defines the regression requirements for preview development. It does not change the game or migrate saved data.

## Storage compatibility

- The playable preview versions 7.7 through 7.13 use the existing `our-slice-preview-7-7::` storage namespace. Preserve this namespace unless a migration is explicitly designed and tested.
- Preserve the active `our-slice-build-v1` array, including object IDs, room geometry, openings, rotation, deleted/tombstone records, and timestamps.
- Preserve `our-slice-build-history-v1` undo and redo stacks when saving or restoring a chapter.
- Preserve `our-slice-economy-77`, `our-slice-bush-v2`, `our-slice-cafe-v1`, `our-slice-foreshore-v1`, and `our-slice-save-slots-v1`.
- Full safety exports must include active game keys, chapter slots, building history and the pre-restore snapshot. An export must not mutate storage.
- A failed chapter restore must not leave the game in a partly restored state. If rollback also fails, retain a recovery snapshot and present a clear error rather than silently proceeding.
- Restoring an older chapter with no buildings must never silently replace an active property with buildings.

## Automated browser acceptance tests

1. Seed a browser context with synthetic progress and multiple rooms/furniture objects. Reload; verify object IDs, inventory, money, chapter count and room openings are unchanged.
2. Create a room; add a doorway; verify passage at the doorway and wall blocking elsewhere.
3. Move and duplicate furniture; reload; verify both objects remain and rotation is preserved. Undo/redo and reload again.
4. Save a chapter, make changes, restore it and compare saved game state and build history.
5. Export all chapters; parse the JSON; confirm the required keys and representative values. Export again; ensure the original storage is unchanged.
6. Inject a storage write failure midway through chapter restore; verify rollback. Inject rollback failure; verify emergency recovery data is preserved.
7. Run in a fresh context without saved data; verify initial gameplay still loads.
8. Run the same checks at desktop and mobile viewport sizes; report which tests use pointer simulation rather than actual touch hardware.

## Development and release rules

- Work in isolated branches and pull requests; do not edit or release the live `index.html` without explicit user approval.
- Use synthetic data in automated tests, never a real user's recovered backup.
- A JavaScript syntax check is not a gameplay test. State clearly whether browser tests and CI actually ran.
- Existing PR #2 (`dev/preview-playwright`) and PR #3 (`dev/rollback-regression`) contain browser regression work; avoid parallel edits to those branches.
- Do not merge development branches into the live game without approval.

## Remaining coverage

Online multiplayer synchronization, actual mobile touch behavior, long-duration play, and aesthetic/gameplay feel require separate testing and should not be represented as passing based on Chromium smoke tests alone.
