# Christmas release handoff — 18 December, noon AWST

## Verified baseline
- Public main was `b0d81cbc7ad22fed47227df43ff85083e9f8396f`; unchanged. The private playtest was updated with Tegan's approval and is still owner-only. Exact game commit `38571cd4a3ba913ded3908e15e8c04942baa7f80`, HTML blob `ffedd6746dc7db1fac6c3bf686515e0478551b2c`, PeerJS blob `77d84ffc5c5d66a5329c57e0feafe03518e9929b`.
- That game commit was 155 commits ahead of and 0 behind main with 34 changed paths. The playable footprint is index.html and the added bundled PeerJS script; keep the bundled licence. The rest is checks, workflow and documentation. No historical preview or save namespace file is replaced.
- [84 browser and 3 household checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/50201732430) plus [live service passenger recovery](https://github.com/TeganDaweegan/Our-slice/actions/runs/50214210296) passed on the exact game files. The live pairing used one runner. It is not physical signoff.

## Single route to release
1. Keep the exact approved candidate as the baseline. Follow [the short two-phone rehearsal](../QA-CHRISTMAS-TWO-PHONE.md) after helper access is explicitly approved and verified. A pass needs shared arrival, app-switch rejoin, restored progress and separate pockets.
2. If it fails, fix only the specific release blocker on a test branch, retest and verify the new game bytes. Keep added artwork and full geographic collision out while co-op is unverified.
3. After explicit approval of public integration, compare current main again. Prefer one reviewable candidate over merging each historical PR separately. Retain the regression suite relevant to the code; do not merge a QA-only workflow into main by accident. Canonical, regular browser and WebKit backup workflows have main or PR triggers; the mixed-browser, map-review and driver-replacement workflows are limited to named QA branches. A WebKit backup check is not evidence for WebKit hosting.
4. Verify the public build's files after publication and record the approved predecessor as the rollback reference. Do not overwrite or publish anything during rehearsal preparation.

No publication, main changes, access changes or PRs were made by this document.

## Rollback references (verified 3:30 pm Perth)
- The owner-only Site still serves v8, and its archive is retained. The previous owner-only v7 also has a retained archive and recorded source commit `203a92e83efb0bb4c7c1dd51807cb5f66d19362e`. It lacks the newer rejoin fixes and is a rollback reference only, not the co-op rehearsal target. If the private build needs a rollback, verify the exact prior version and current owner-only access, get approval, and never ask testers to clear their browser storage.
- The public fallback remains the verified current main commit `b0d81cbc7ad22fed47227df43ff85083e9f8396f`. Recheck it immediately before public integration; do not reset or force-push if main has moved. Use a reviewed rollback change only after separate approval if one is needed.
- No rollback or release action was performed.

## Physical-test setup decision (verified 4 pm Perth)
Use Tegan's Android Chrome phone as the driver and room host. A helper's Android phone or iPhone can be the passenger: [both Android-like profiles reopened in turn](https://github.com/TeganDaweegan/Our-slice/actions/runs/50240568035), and an [iPhone-like WebKit passenger rejoined a Chromium host](https://github.com/TeganDaweegan/Our-slice/actions/runs/50232144405). Do not swap roles as the first test: WebKit hosting remains unverified. The [WebKit save check](https://github.com/TeganDaweegan/Our-slice/actions/runs/50225285147) checked backups and chapter updates, not co-op. Use the approved private build once helper access is verified. The same runner hosted both simulated profiles even when the live room service was used, so none of these checks substitutes for a ride from two physical phones. The Site is still v8 and owner-only. Main did not move.
