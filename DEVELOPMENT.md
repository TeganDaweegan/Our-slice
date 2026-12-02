# Our Slice — canonical integration checklist
Development target: dev/christmas-integration, index.html on that branch only. Main is live and must not be edited or merged without approval. Historical previews are frozen recovery references. Preserve our-slice-preview-7-7 storage and existing saves.
Feature target 10 December; release 24 December 2026.
## Evidence
- Main baseline 8ca10973e2ed7207f0461a890686fb8c985b7f40; preview branch diverged by 263 commits versus 64 on main. Do not wholesale replace either.
- Preview head 75cf597e6fd9072f1748c5859aafd049e001b405 passed backup manifest, browser and property workflows; these results do not verify integration.
- Coastal discovery immediate save and peer sync ported in 4b706e6ee3329ddbf801080521c246901c95faea; readback structural checks: {"helper":true,"sites":8,"walk":true}. Browser untested.
## Priorities
- [ ] Port safe preview migration and backup manifest diagnostics; verify namespace compatibility and rollback before any live changes.
- [ ] Reconcile preview-specific crop sync with newer household transaction receipts; preserve van receipts and atomic persistence.
- [ ] Port compatible preview regression tests and run integration browser tests; verify two physical phones.
- [ ] Audit building, irrigation, shops, travel, camping and activities; preserve existing implementations.
- [ ] Complete missing destination interactions, artwork and mobile polish.
## Known limitations
No physical two-phone verification; observatory is a prototype; full feature parity not established. PRs #1, #4, #5 remain separate. Scheduled development should use this integration branch only after checking its latest head and coordinating edits.
## Exact next task
Inspect preview backup manifest and restore diagnostics against integration save/export code, port missing compatible diagnostics without changing existing storage keys or overwriting saves, and add regression coverage.
