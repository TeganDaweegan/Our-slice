# Our Slice — canonical development
**Only index.html on main is the playable development target.** Historical test-7-*.html files are frozen recovery references, not separate games. Never develop features in them. Preserve their storage namespaces and existing saves. Do not redirect or delete them until migration is verified.
Target feature completion 10 December 2026; release 24 December.
## 2 December — portable backup under full storage
- Main baseline `b0d81cbc7ad22fed47227df43ff85083e9f8396f`. With storage writes deliberately rejected, leaving the bush for the foreshore and exporting a download produced a backup with the old scene.
- Fix commit `c135912235cb6ad54e11f2abd137d85f0745a33e` exports the running game without relying on an autosave write. The test verifies the current scene, inventory, money, building and undo history with synthetic saves. The backup format and complete raw safety export are unchanged.
- Local suite: `node --test --test-concurrency=1 tests/*.test.cjs tests/household.cjs tests/smoke.cjs tests/property-history.cjs tests/canonical.cjs` with the repository served on localhost port 8765 passed 45/45. The regression runs in the existing browser workflow. Physical two-phone and iOS Safari acceptance remain open.

## Consolidation audit
Compared named functions in previews 7.6–7.13 against main. Main now includes furniture copy, room relocation, fences/gates, crop beds, physical irrigation, shared household transactions and full raw safety export. Preview one-minute carrot mechanic is superseded by the approved day-based garden. Function comparison is not full behavioral equivalence.
Open PRs #1, #4, #5 require diff review; do not merge wholesale or overwrite main. Preserve save diagnostics and requirements.
## Next tasks in order
- [ ] Review remaining PR diffs and preview behavior differences; port only missing compatible features into index.html.
- [ ] Add safe preview-to-main migration and verify backups before changing any old entry points.
- [ ] Run live browser and household regression tests; resolve failures; verify two phones.
- [ ] Audit existing shops, building, travel and activities before adding anything.
- [ ] Complete genuinely missing Dwellingup, Northcliffe, FIFO, travel, personal touches and mobile release acceptance.
Every session: inspect canonical code first, implement only missing work, test, commit and update checklist. Do not claim tested completion from code presence.

## 2 December — recovery manifest
- Ported PR #5 export manifest to main in 791313eeecc48b369405660121fb17b3d22acbc1. Preserves all raw entries, including preview namespaces; reports per-key building/chapter counts and malformed arrays. Browser tests pending.
- PR #4 reviewed: documentation only; preserve its regression requirements. PR #5 now spans 263 commits and 17 files; do not merge wholesale.
- Exact next task: add regression coverage for canonical export manifest (multiple namespaces, malformed arrays, unchanged storage), then compare remaining preview gameplay functions against main.

## 2 December — canonical backup regression
- Added three Node VM regression cases in c6f88cc9037eb237275563a62b4c53bff431408f, exercising actual export code with synthetic storage and download stubs.
- Added main-branch CI workflow in 86100fce7735e650f01957f4b6591fe513a723c1. CI result pending; not a browser test.
- Exact next task: compare preview 7.14 gameplay functions against canonical index and port missing compatible behavior; check backup CI result when available.

## 2 December — coastal multiplayer integration
- Ported missing discoverCoast behavior in 6d5090c2ca1a82b7a457040ec6a34f0abab3719e; all local coastal discoveries now save and broadcast once, including walking-triggered discoveries and later jetty completion. Incoming merge remains separate to avoid echo loops.
- Remaining preview-only named functions relate to legacy crop requests/awards and irrigation; compare semantics with canonical day-based crop and household transaction systems before porting.
- Exact next task: add coastal sync regression coverage and inspect crop reconnect semantics. Browser and two-phone verification pending.

## 2 December — coastal regression and crop audit
- Added three coastal VM regression cases (519dc9e6fe293d7e867d6cbdd7d0eb923da4ea91); expanded CI to canonical test glob (781bd0c6dc3e66b082bc41f67bd6c6913df3de2f). Results not yet verified.
- Canonical harvest requests already persist IDs and room association, retry on reconnect, and use host receipts. Do not port legacy crop award protocol wholesale. Guest planting currently sends an unacknowledged request; needs explicit reliable acknowledgement or state reconciliation.
- Exact next task: inspect host plant action and implement reliable guest planting feedback/reconnect handling without replacing day-based garden.

## 2 December — reliable guest planting
- Implemented room-bound pending planting IDs, reconnect retry, persistent host receipts, duplicate suppression, explicit success/decline and rollback on host save failure in 3a16680213e0bbf33889fce44801961b80af658e. Existing growth durations unchanged.
- Exact next task: test planting retry/duplicate/rollback and inspect guest seed purchase reliability. Runtime tests pending.

## 2 December — seed purchase reliability
- Seed purchases now use persistent room-bound pending IDs, host receipts, retry, explicit acknowledgement and rollback (31794539c774321e041fada727743a3e9e94d699).
- Added six VM regression cases for planting and seed purchase replay, rollback and invalid crop rejection (4679a9463243d9f77cc6837664388e152a6cfdd3). CI execution unverified.
- Exact next task: verify canonical CI and fix failures, then finish preview migration audit and proceed to missing travel/activity gameplay. Avoid further legacy garden rewrites.

## 2 December — preview recovery history
- Existing local and imported recovery chooser already separates namespaces and requires confirmation. Fixed omission of building undo/redo history in e13931c4b231a9b194a4613c2b598e116966add9; added two regression cases in df62feb6e97743a45287a5f09d00a1352d7e7ee6.
- CI lookup returned no runs; connector only exposes PR-triggered runs, so main push results remain unverified.
- Exact next task: preserve preview chapter slots through explicit non-destructive import, then audit travel/activity implementation. Do not delete preview files.

## 2 December — historical chapter copy
- Added explicit non-destructive chapter copy from local or imported raw recovery, including chapter-only backups, namespace labels, validation, duplicate detection, capacity refusal and write verification in 6cbdff53fc9a0461afec98d29ac92163b65c153b. Existing active progress and historical keys remain untouched. Runtime verification pending.
- Exact next task: add chapter copy regression tests, then inspect Dwellingup/Northcliffe/FIFO gameplay and implement the first genuinely missing activity.

## 2 December — activity integration
- Added three chapter migration regression cases in 72cdd3341f4fa6e6b1ce1d6f190d212923faf514.
- Audit found existing Dwellingup fly swatting, Northcliffe daily per-player search, FIFO parking/flight/mining/wildlife/gallery. Do not recreate these.
- Added live individual and combined Dwellingup scores in cdd1abd2456ef75a5e64d1577a99349fc35b3b18. Independent fly populations retained; score exchange is session-local, not persistent. Runtime tests pending.
- Exact next task: ensure fly score resync on reconnect and inspect activity exit controls and remote avatar rendering, then improve FIFO parking gameplay.

## 2 December — activity reconnect
- Fly scores now resend on connection open, clear stale partner state on disconnect, and resume without resetting an active round (7945d7102b8739348f5628e2f8babeb528f45ee5). Existing Set up camp control opens activity exit menu; clarified instructions. Remote avatar overlay already runs after all scene rendering.
- Exact next task: implement FIFO parking race against moving NPC cars rather than guessing hidden free bay; add activity regression coverage. Live tests pending.

## 2 December — FIFO parking race
- Replaced hidden bay guessing with randomized visible occupied/free bays, moving NPC contender, manual movement and proximity-based parking confirmation in 5896efe9ca335c702713168c4956ababbc52bba9. No penalties; new vacancies appear. Existing independent flights retained.
- Exact next task: test parking occupancy transitions and valid parking confirmation; audit terminal boarding and return state, then progress road trip controls. Browser and two-phone verification pending.

## 2 December — manual shared road trips
- Manual driving introduced in 7f5194ae545110a115e1737a621a490325db7dc3 (user-supplied prior commit; implementation inspected in main).
- Driver-authoritative shared progress and passenger input isolation implemented in f8e22b96b513abc55cc2e86698b981c385d3521a. Initiator drives; passenger receives progress and arrival. Runtime tests pending.
- Known limitation: disconnect during a journey can strand the passenger; no reconnect receipt or arrival replay yet. Existing road display is linear, not a geographic network.
- Exact next task: implement reconnect-safe shared journey state and arrival acknowledgement, then mobile controls and designated road/bridge network. Preserve independent flights and saves.

## 2 December — shared journey reconnect
- Implemented in c9bb0a826e9cee67bba9faa4c470c48e1908b81d: pause driver offline, resend active progress and pending arrival on reconnect, acknowledge duplicate arrivals, clear session state on explicit disconnect.
- Runtime verification pending. Recovery is in-memory only; page reload and disconnect during invitation acceptance remain unsupported.
- Exact next task: regression coverage for reconnect/arrival replay and mobile driving controls; then designated road network and bridge restrictions.

## 2 December — mobile driving input
- Immediate digital throttle, opposing-input cancellation, modal pause and background input reset implemented in 885c37aba35673dcecf871406d80a3904674ee50. Physical phone tests pending.
- Exact next task: implement designated connected countryside road routes with explicit bridge segments, preserving manual progress and shared driver authority. Add travel regression coverage.

## 2 December — countryside road graph
- Connected weighted road graph, route selection, variable journey duration, leg labels and visual bridge crossings implemented in d107e526989b901feaf56b97362492d65f656741. Road travel remains constrained to linear route progress; free steering and geographic collision map not implemented. Network topology and lengths are provisional design defaults.
- Known issue to address: shared passengers must receive the driver's route rather than independently calculating from their own scene. Verify invitation origin and route validation.
- Exact next task: transmit and validate shared route origin, add route graph and travel regression tests, then implement spatial road/bridge collision and inspect missing original design features.

## 2 December — route validation and regression coverage
- Shared departure validation and common route origin implemented in 89f00d78e86fca6e06c8d87ec43f45e5f78c23a5. Both players must be at the same departure scene.
- Four Node regression cases added in e71d6ccfffd6108e53baa95eb877b26f3b5b72df, covering connectivity, invalid destinations, bridge designation and route symmetry. Execution not verified.
- Exact next task: spatial road steering with road-edge collision and bridge-only water crossings; then shared steering state and live regression testing.

## 2 December — bounded road steering
- Implemented lateral lane bounds, up/down throttle and left/right steering, driver-authoritative lane sync and reconnect replay in 85b977dc2b24be3cbb16c2f98a195d48abc78778. Existing route graph preserved. This is corridor steering, not full geographic terrain collision. Runtime verification pending.
- Exact next task: add steering bounds and passenger replay regression tests; verify rendered vehicle footprint against road edges on small screens; implement geographic terrain collision and bridge-only crossing validation. Verify CI and two-phone behavior.

## 2 December — vehicle footprint and parallel ownership
- Road and bridge deck footprint constraints and responsive vehicle scaling committed in e26a880b040c0507c62b668cc45aed125c6048a3. Independently checked arithmetic for 24 screen/bridge/lane combinations; all within vertical bounds. Actual browser execution unverified.
- Codex assigned testing/debugging; hourly automation assigned missing gameplay on separate branches; interactive session owns road travel and main integration.
- Next: geographic road/water collision beyond the existing constrained corridor, then integrate verified PRs. Preserve all saves and previews.

## 2 December — canonical mobile and co-op QA
- Tested the canonical game with Pixel 7 and iPhone 13 Chromium emulation. Public PeerJS room creation and join passed with two isolated browser contexts in the cloud.
- Local WebRTC regressions passed for shared purchase and insufficient funds, van transfer retry after a dropped receipt, mobile trip controls, and disconnect/reconnect during a journey. Recovery passed for copying and restoring a historical chapter while preserving the preview namespace.
- Reproduced silent loss of the oldest chapter when adding a 13th. Creation now refuses at capacity and preserves unreadable chapter lists for recovery. Creation below capacity passed.
- Local results on b94607b, based on main b0d81cb. All 51 cases passed (28 Node, 23 browser). Preview files were exercised by existing regression tests and kept frozen.
- Release acceptance still needs two physical phones on separate networks, including iOS Safari. Shared trip recovery after a page reload and disconnect during invitation acceptance remain documented gaps. Geographic road collision is in parallel development.

## 2 December — save recovery and road regression QA
- Baseline main `b0d81cbc7ad22fed47227df43ff85083e9f8396f`. Hosted canonical Node run 46817143577 passed 21 cases. The path-filtered browser run 46817120856 passed 16 browser and 3 household cases at `e26a880b040c0507c62b668cc45aed125c6048a3`, the same game blob.
- Mobile Chromium reproduced three recovery failures on the baseline. A corrupt pre-restore snapshot hid valid preview choices, a complete backup import omitted the prior snapshot, and a restore that rolled back successfully replaced the older safety snapshot. The fixes preserve the older snapshot on successful rollback and retain the new emergency snapshot if active rollback is incomplete.
- Code commit `4f4a83f616c32049355ec343ba2000b5c3c664a3`. With localhost serving the checkout, `node --test --test-concurrency=1 tests/*.test.cjs tests/household.cjs tests/smoke.cjs tests/property-history.cjs tests/canonical.cjs` passed 51 cases. The new checks include body and wheel bounds, driver/passenger input isolation, and a touch-driven trip over the signed Dwellingup bridge. Node CI now includes the existing road graph tests.
- Reused PR #6's three shared cases against this commit via `node --test --test-name-pattern='^shared ' /workspace/Our-slice-qa/tests/canonical-mobile.cjs`. All three passed over local WebRTC. The test file is from `b94607b`.
- Road handoff: the departure message still says Right drives even though Right steers and Up drives. Geographic collision, reload during a shared trip, interrupted invitations, and physical two-phone acceptance remain open. Recheck these against the interactive road branch when it is ready for QA.

## 2 December — mobile room entry and interrupted-departure QA
- Baseline main `b0d81cbc7ad22fed47227df43ff85083e9f8396f`. A mobile Chromium typing test reproduced `wasde1` becoming `e1`. Global movement shortcuts consumed the other letters.
- Code commit `eb458ffa532d4d72cc0dc67ecc8ee5cc36306f8e` preserves editable input and cursor keys while retaining the existing game controls. With localhost serving the checkout, `node --test --test-concurrency=1 tests/*.test.cjs tests/household.cjs tests/smoke.cjs tests/property-history.cjs tests/canonical.cjs` passed 44/44. Three shared scenarios from PR #6 also passed after switching the join step to type a lowercase room code beginning with W.
- Local WebRTC fault-injection probes: dropping the first `travel-arrived` receipt and reconnecting replayed the acknowledgement and allowed a new invitation. Dropping `travel-go` immediately after passenger acceptance, then closing and reconnecting the data channel, left Kieran in `bush` while Tegan reached `foreshore`. This is a confirmed road release blocker for interactive development. Next acceptance check is both arrivals after interrupted departure and page reload.
- PR #7's Node, push browser and PR browser checks all passed. Physical two-phone acceptance remains open.

## 3 December — co-op release integration candidate
- Combined QA PRs #6–#12 on main `b0d81cbc7ad22fed47227df43ff85083e9f8396f` in an isolated candidate. Kept both recovery and live backup capture, FIFO parking in the live café save, and all test registrations. Historical previews were not changed.
- Node and browser command (local HTTP server on 8765, Playwright 1.62.1, Chromium 158 headless): `node --test --test-concurrency=1 tests/*.test.cjs tests/household.cjs tests/smoke.cjs tests/property-history.cjs tests/canonical.cjs tests/canonical-mobile.cjs`. Result: 61/64. All 27 standalone Node tests passed; three local WebRTC cases timed out during room pairing, before gameplay assertions. The same three cases timed out at the same pairing step against unchanged main with the same browser. This run does not establish a co-op regression or a co-op pass.
- GitHub Pages served the unchanged main index byte-for-byte at the time of the check. Neither the live site nor real saves were changed.
- Next: verify the integration candidate on hosted CI; then address interrupted departure and passenger reload, and the missing touch throttle when walking buttons are hidden. Verify the deployed room pairing and café-to-bush opening separately before the cross-network physical two-phone release test.

## 3 December — interrupted shared road trips
- Based on integration candidate `bebf13d`, whose hosted browser and local-WebRTC workflow passed (run 47067022607). The driver now includes the route with progress and arrival replay. A previously accepted passenger can rejoin the same room after a reload in the same tab and resume from the driver's snapshot, including if the departure packet was lost. Arrival receipts prevent a repeated arrival from moving the player twice.
- The passenger's ride receipt is room/role-bound, expires after two hours, and is removed on explicit disconnect, cancellation, or departure from the origin for unrelated travel. No persistent game-save or frozen preview formats changed. The driver must keep their tab open; this does not restore a reloaded driver or a closed passenger tab.
- All 31 local Node checks passed, including four new protocol tests. Added two mobile Chromium WebRTC regressions for interrupted departure and passenger reload; verify the hosted browser result before merging or deployment. Repeat co-op acceptance on two physical phones.
- Next: verify both changes in hosted browser CI, then test the real hosted pairing and café opening. Keep the live game unchanged until the candidate is verified.
- Touch driving: the directional pad is now temporarily available to the driver even if walking buttons are disabled. The saved walking preference is not changed, and the pad returns to that preference on arrival or leaving a shared trip. Corrected the throttle/steering instructions. The mobile bridge regression now tests the hidden setting before, during and after a trip.

## 4 December — paired Goose Café opening
- On the road recovery candidate, the first café exit now brings a connected partner home too if they are on their own first café visit. Both profiles save the opening as completed, and a duplicate message cannot replay Aggie’s greeting or move an established save. Solo and later café exits keep their earlier behaviour.
- Added three Node regressions and a paired mobile Chromium play-through starting in the café. Release verification still requires the hosted candidate’s production pairing and actual phones on separate networks.

## 4 December: active world calendar candidate
- The world calendar was driven by wall time, which advanced eight game days during an eight-hour absence. It now accumulates visible play time, saves with café progress and resumes the saved time. Existing saves retain their prior displayed day on first upgrade.
- An established campsite offers Sleep until morning. Solo players or the co-op room host can advance to dawn; guests follow the host's calendar. On leaving, a guest's independent clock never rewinds. Crop simulation remains unchanged.
- Added deterministic cases for active play, background and offline pause, migration, sleep, failed writes, season rollover, host sync and disconnect. Check touch and two-browser tests before merging.

## 5 December: co-op game day in portable saves
- Reproduced a guest export with Northcliffe progress from shared day 8 but the guest's independent day 1 in the file. A fresh restore showed day 1 and hid the day 8 checklist.
- Portable backups and chapter snapshots now capture the visible shared calendar without changing the guest's independent automatic save path. Added a deterministic failing-before/passing-after regression plus a two-browser test of chapter creation and export/import after an eight-hour wall-clock jump.
- No live game, preview or real saves changed.

### 15 December: Christmas room startup (test branch only)
- Based on `ff251110e` (shared furniture and co-op save fixes). The game serves the same pinned PeerJS 1.5.5 client locally instead of needing an unpkg download. Include both `index.html` and `vendor/` in any preview package.
- In a clean cloud browser test of unchanged `ff251110e`, the CDN request failed and both browsers had no Peer client. With the bundled client, both loaded it and the host reached the signalling WebSocket attempt; the socket failed from that environment. This does not prove an outage or explain the earlier private-site timeout.
- Room creation now clears a stalled attempt after 15 seconds and lets the host retry with a fresh code. This does not replace or repair the public signalling service. All 56 Node checks passed, including the pinned asset, timeout and retry, stale errors, and keeping an open room intact.
- Next: verify the bundled asset and successful room creation and join on a private hosted test. Then verify van travel, passenger refresh/rejoin and saved arrival on separate phone networks. No public or private deployment changed in this task.

### 15 December: unattended co-op connection diagnosis (QA-only branch)
- Exact v4 game source `886b9e8e` exercised in two isolated cloud-preview tabs using the real PeerJS signalling service, with only a test script inserted before PeerJS. Room code issued; host applied the remote offer and local answer, guest applied the local offer and remote answer. Both finished local ICE gathering without emitting a candidate; the game data channel did not open in the observation window. Ignore “Peer 1” in this run: it is PeerJS's startup compatibility probe. “Peer 2” was the actual game connection.
- This isolates the observed failure after room signalling and before a usable peer-to-peer transport in that browser environment. It does not establish why the browser produced no candidates, whether player phones are affected, or whether a relay would fix it. Local-signalling CI is not evidence of a separate-network pass.
- Reproduce on an isolated, disposable test origin: copy `index.html` and `vendor/` to the preview root; copy `tests/support/rtc-stage-probe.js` there, and add its deferred script immediately before the PeerJS script in the preview copy only. Open two test tabs, create a fresh room, join and compare the stage output. The probe retains only whitelisted state/type values and event names in memory. Do not ship it, collect raw signalling, or use real saves. The regression covers successful phase capture, no-candidate completion, error redaction, and bounded output.
- Next: get a second real browser/network vantage where WebRTC candidates are supported, then determine whether a peer route opens or an approved relay is required. The private v4 and public main are unchanged.

### 15 December: independent runner co-op check (QA only)
- Dedicated branch `integration/christmas-live-room-dec15` opts the existing hosted Chromium suite into one real-signalling smoke case. Two independent emulated phone profiles open unmodified game code from the runner's loopback HTTP server, create and join a room over the real game signalling path, and try rejoining after a guest reload. No real saves; only bounded RTC state labels on failure. Branch-local opt-in keeps normal regression runs deterministic. To run deliberately with the existing local test server and Playwright installation, set `OUR_SLICE_LIVE_ROOM_SMOKE=1` for `node --test tests/support/live-room-check.cjs`.
- The result can distinguish the cloud browser's no-candidate observation from an independent runner result. A pass cannot verify private-site access or a real two-phone Wi-Fi/mobile-data connection. After a pass, use this vantage for driving and saved arrivals; after a failure, inspect the stage and candidate types before changing transport. No deployments or audience changes.
- On the initial exact QA revision, GitHub Actions run [49525530802](https://github.com/TeganDaweegan/Our-slice/actions/runs/49525530802) passed all 41 browser cases, including real room registration, two-profile pairing and guest rejoin after reload. This is independent of the cloud browser that gathered no candidates, but still uses one runner.
- Extended this branch's opt-in check through shared HiAce departure, touch throttle, passenger reload and rejoin mid-drive, both arrivals and a second reload to verify saved scene and position. Game code and deployments unchanged. Check the extended run before proceeding to physical Wi-Fi/mobile-data acceptance.
- At 8 pm Perth, [run 49529532479](https://github.com/TeganDaweegan/Our-slice/actions/runs/49529532479) confirmed the live drive reached saved arrival scenes on both profiles after a passenger reload and rejoin. The final restore check failed, with no role or precise assertion reported; 40 other browser tests passed. The revised QA check verifies each role separately after a regular idle save, allows minor movement immediately after touch release, requires the exact settled position after reload, and prints only synthetic map coordinates plus the failing stage. This is not a product fix or a confirmed restore pass.
- [Run 49535215820](https://github.com/TeganDaweegan/Our-slice/actions/runs/49535215820) replayed live pairing, mid-drive guest rejoin, both arrivals, and the host's foreshore reload. The host x was identical and y differed by roughly 0.000000015 map units; the exact floating-point comparison failed before the guest's final reload. The acceptance check now requires the same destination and position within 0.01 map units. This is a test correction, not a save-code change. A fresh hosted pass must still verify both roles; physical Wi-Fi/mobile-data acceptance remains open.
- [Run 49541456295](https://github.com/TeganDaweegan/Our-slice/actions/runs/49541456295) passed 41 Chromium cases and 3 household cases. With the unchanged game code and real room service, one GitHub runner's two synthetic phone profiles joined, resumed the shared HiAce drive after the guest reloaded, and each restored its saved arrival. No deployment changed. The prior red rail was a subpixel test assertion, not evidence of lost progress.
- 9 pm Perth: confirmed the existing private v4 deployment is still owner-only and the actual hosted URL prompts for ChatGPT sign-in in the cloud browser. No owner session was available. Stopped before collecting credentials or changing audience; game startup and pairing on the hosted origin were not exercised. The passed runner check is not a substitute for signed-in private-host access or physical Wi-Fi/mobile-data acceptance.
- Next acceptance step when convenient: check the signed-in link opens on the owner's phone first (no helper or game changes needed). Leave separate-network play open until both intended accounts can access the build and join, drive, reconnect, and reload. Do not widen access without approval.

### 15 December: recover from a stalled first guest join (test branch)
- A first guest connection that never opens now times out after 18 seconds, cleans up that attempt, and leaves the typed code ready to retry in the same dialog. The dialog announces progress and retry advice. An unknown room gets distinct advice. A successful data channel cancels the initial timeout; stale events cannot close a newer retry. Existing automatic reconnection after an open connection is unchanged, as are saved trips and game state formats.
- This improves the experience of a failed join; it does not change the transport or claim to fix the private site's network path. Run normal co-op regressions and the live drive/reconnect check on this revision; no deployed change.
- [Run 49552692926](https://github.com/TeganDaweegan/Our-slice/actions/runs/49552692926) passed all 41 browser cases plus 3 household cases on the guest retry revision, including real-service drive, mid-trip guest rejoin, and arrival restores. Added a focused touch browser regression that drops the first join attempt before a channel can open, checks the visible timeout and retained code, then pairs normally on retry. The fault injection is test-only. Neither deployment changed.

### 15 December: Christmas candidate acceptance handover (10:30 pm Perth)
- `ecc8fbe1` passed [42 Chromium checks and 3 household checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/49557364553). The touch test held the guest on a stalled channel, then verified the retry message, untouched input, and successful retry. A separate case over the real room service joined, rejoined mid-drive, and reopened both saved arrivals on one runner. Chromium's iPhone profile is not Safari or a physical iPhone.
- [Compared against private v4 source](https://github.com/TeganDaweegan/Our-slice/compare/886b9e8e672be02421e1fbed01bfc291874bee04...ecc8fbe1ae76f12e0acaa31267a8e01cd2331570): the only shipped game file that differs is `index.html` (guest retry and status text). The bundled client is identical; the remaining differences are tests and this ledger. The new retry is not deployed. Public main is still `b0d81cb`.
- Sign-off remains open: first confirm the intended account can open the private game, then confirm the approved second account can open it. On separate physical phones, use Wi-Fi for the host and mobile data for the guest. Create/join a fresh room, take one HiAce drive, reload and rejoin as passenger while the driver stays in the game, and reload both players after arrival. Pass only if both reopen at that destination; note the first failing step, with no recording or room code needed. Until access is approved, use internal test environments only; do not invite or deploy automatically.

### 15 December: mixed browser engine acceptance probe (11 pm Perth)
- The Chromium mobile profiles did not cover Safari's engine. A QA-only hosted workflow on the Christmas test branch reuses the real-service drive, mid-drive guest reload and both arrival restores with a Chromium host and a WebKit guest. It tests both browser engines on one Linux runner, not a physical iPhone or separate networks. No game files, live site, or private playtest changed.
- [First mixed-engine run](https://github.com/TeganDaweegan/Our-slice/actions/runs/49569241954) established a live channel, rejoined WebKit after reload during the shared drive, and reached both saved arrivals. The final host position comparison failed by 0.85 map units (same scene, same x); the check was comparing an earlier save to the result after a later navigation-time save. This is a hypothesis for the mismatch, not yet a verified cause. The next run records the actual last save before navigation and compares the restored position to it, keeping the 0.01-unit tolerance and both role checks. The parallel [Chromium run](https://github.com/TeganDaweegan/Our-slice/actions/runs/49569241760) passed 42 browser checks and 3 household checks. Only test and ledger changed; no deployment or physical-device sign-off.
- [Corrected Chromium-host / WebKit-guest run](https://github.com/TeganDaweegan/Our-slice/actions/runs/49576033444) passed on `ec7609a`: it restored both exact final saved positions after a real-service join, shared drive and guest rejoin. The same revision passed [42 Chromium browser checks and 3 household checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/49576033449). This validates the revised comparison on the runner, without any product change.
- Reversing the roles in the next QA run to check WebKit room creation and hosting rather than only guest behavior. Touch still controls the menus; driving uses the game's normal keyboard control in WebKit because Chromium's touch-hold automation is not available there. This is not a Safari touch-drive, hosted-site, or physical-phone test. Nothing was deployed.
- At 12:30 am Perth on 16 December, `367fb680` still passed [42 Chromium co-op and browser checks plus 3 household checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/49582911492). The [WebKit-host run](https://github.com/TeganDaweegan/Our-slice/actions/runs/49582911425) reached the 12-minute job cap while downloading Ubuntu dependencies and never ran the game. Retried only that job on the same revision, without duplicating the passing Chromium suite. If package installation times out again, move this test to a prebuilt Playwright runner image matching the installed package version, then verify setup and the actual game result separately. No new product changes, deployment, or device sign-off.
- At 1 am Perth the isolated retry again reached the job cap during dependency installation; WebKit hosting has not run yet. Switched this branch-only mixed test to the [official prebuilt Playwright container](https://playwright.dev/docs/docker), pinning both image and npm package to 1.62.1, with no runner apt install. The test server remains loopback-only, checkout does not retain credentials, and only synthetic saves are used. No game source or deployment changed. Inspect setup first, then check real room creation, shared drive, rejoin and both position restores in the job log.
- At 1:30 am Perth, [WebKit-host run 49595799038](https://github.com/TeganDaweegan/Our-slice/actions/runs/49595799038) passed on `60773b9`. The prebuilt image initialized and the WebKit host created the room, drove with the normal keyboard control, picked up the reloaded Chromium guest mid-trip, and both switched back in at their exact final saved arrival positions. Both mixed-engine role directions have now passed on this newer test candidate (the opposite roles passed on `ec7609a`; game files match). The browsers shared a runner, not two physical networks.
- The next run pins the game files to `886b9e8e672be02421e1fbed01bfc291874bee04`, the source deployed in the owner-only v4 playtest, and independently runs the Chromium-host / WebKit-guest scenario. It serves that exact checkout only over runner loopback, not from the signed-in Site URL. This closes a version coverage gap if it passes; the private link, physical phones, and separate networks would still need their own check. The newer guest retry stays on the test branch. No new deployment or audience change.
- At 2 am Perth, [run 49602623013](https://github.com/TeganDaweegan/Our-slice/actions/runs/49602623013) confirmed the exact deployed v4 game source `886b9e8` (served from loopback) passed the live room, shared drive, WebKit passenger reload/rejoin, and both exact saved arrival positions. That pass did not depend on the newer guest retry. The reverse-role run is queued on the same v4 files to check WebKit room creation and hosting independently. Nothing has been deployed or shared. Real two-phone access and Wi-Fi/mobile-data acceptance remain the sign-off gate.
- At 2:30 am Perth, [exact v4 WebKit-host run 49609267498](https://github.com/TeganDaweegan/Our-slice/actions/runs/49609267498) set up correctly but failed at the first data channel, before the drive. The offer and answer were applied and both profiles gathered host and server-reflexive candidates; ICE did not connect. This differs from the earlier no-candidate cloud result. It does not establish a regression in the v4 game or confirm that the later guest retry fixes transport: this role direction passed once on the newer QA candidate, and Chromium hosting on exact v4 has passed. Started a job-only retry on the same v4 revision to check repeatability. Do not mark pairing reliable for this role, change transport, or ask for physical testing based on this one runner result. No product, deployment, or audience changes.
- At 3 am Perth, the isolated [v4 WebKit-host retry](https://github.com/TeganDaweegan/Our-slice/actions/runs/49609267498/attempts/2) passed live pairing, the shared drive, mid-drive Chromium guest rejoin and both final save restores. Exact v4 now has a successful run in each role direction, with one observed first-connection failure when WebKit hosted. This is not a guarantee of reliable first-attempt pairing on phones.
- Next run uses the newer guest-retry candidate `ecc8fbe1ae76f12e0acaa31267a8e01cd2331570`, which is not deployed, with WebKit hosting. It deliberately stalls the guest's first offer only in the synthetic Chromium profile, checks the visible timeout and the preserved code, then retries with the real game room service and checks the drive, rejoin and both saves. The synthetic stall tests recovery, not the cause of the observed v4 failure. No product, deployment or audience changes.

### 16 December: live retry result and two-phone sign-off (3:30 am Perth)
- [Live recovery check 49621980142](https://github.com/TeganDaweegan/Our-slice/actions/runs/49621980142) passed against guest-retry source `ecc8fbe1`: WebKit hosted, the targeted stalled Chromium guest hit timeout with its code intact, the next tap connected to the real room service, and both finished and restored their saved arrivals after a mid-drive guest reload. [Normal Chromium run 49621980116](https://github.com/TeganDaweegan/Our-slice/actions/runs/49621980116) passed 42 browser and 3 household checks. The synthetic stall and one runner demonstrate recovery, not cross-network reliability or the cause of v4's one failed host attempt.
- **Current test target:** owner-only v4 is still the exact source `886b9e8`. Exact v4 completed the drive and save checks with either browser engine hosting; one WebKit-host attempt failed its first connection and passed on rerun. The signed-in URL has not been verified from the owner's account. Do not confuse a browser engine pass on loopback with a pass on the private URL or physical devices.
- **Candidate if v4's first join stalls:** `ecc8fbe1` is the tested source with the 18-second timeout and same-code retry; the only game file different from v4 is `index.html`. Review `476c43e` changes only the test harness, workflow and ledger relative to that source. The bundled PeerJS client is unchanged. The retry is a fallback for a failed connection, not a transport fix. Do not deploy it or widen access from this automation.
- **Real-device decision:** first the owner opens v4 on their Android phone while signed in. If the game opens and the helper has authorized access, use Wi-Fi on one phone and mobile data on the other. Join one fresh room, start a shared HiAce drive, reload only the passenger while the driver stays put, then rejoin, finish and reload both phones at arrival. Pass only if both get back to the destination independently. If the first join fails, note which phone hosted, what appeared after about 20 seconds, and whether one retry worked. No video, credentials, room codes or private save contents are needed. Stop at the first step that does not work.
