# Our Slice: two-phone Christmas rehearsal
**Candidate only. This is not on either existing playtest link.** No publication or changes to who can access the game are authorised by this checklist.

## Exactly what was tested
- Game: `index.html` blob `54b20483526e23eba134c4a6afc24c388fd92d21`. Packaged PeerJS blob `77d84ffc5c5d66a5329c57e0feafe03518e9929b`.
- [78 browser checks and three household checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/50114505254).
- [Two Chromium profiles emulating Pixel phones](https://github.com/TeganDaweegan/Our-slice/actions/runs/50114505247) and [Chromium host with WebKit guest](https://github.com/TeganDaweegan/Our-slice/actions/runs/50094663555) passed live pairing, replacement host tab during an interrupted drive, both persisted arrivals and fresh pairing at the saved destination. Each pair shared one runner. These results are not evidence from two phones or two networks.
- [WebKit hosting stalled before pairing](https://github.com/TeganDaweegan/Our-slice/actions/runs/50101427878); the [isolated relay check](https://github.com/TeganDaweegan/Our-slice/actions/runs/50108875298) also stopped before the drive. Do not promise WebKit hosting or a production relay workaround.
- This candidate includes the in-scene clock and pocket items, the parked HiAce map tap, and the later room and drive recovery. It is not the earlier v8 that was awaiting approval and does not include the separate bush-clearing art branch.

## Short physical acceptance check
Only after the exact build is staged and the helper's access is approved and verified. Leave real saves alone. Use a fresh named rehearsal save on each phone. Do not paste room codes or record personal game data in feedback.

1. Open the same approved link in the regular browser on both phones. Let the Android phone host in Chrome; ideally one phone uses Wi‑Fi and the other mobile data. Create a room on the host and join as the other role on the guest. Verify both show connected before choosing a route.
2. At the bush block, tap the HiAce to open the map; choose Cuntown. The guest taps the passenger invitation. Start driving together. Halfway through, the driver releases the control and switches to ChatGPT. Leave the passenger's game open.
3. The host returns to their existing browser. If the game is offline, open the same named rehearsal save if necessary, then tap **Resume room**, not **New Game** or **Create room**. Wait for both to reconnect. Finish driving and check that both arrive in Cuntown with the same roles and separate items.
4. Reopen both rehearsal saves and verify the arrival and existing items are still there. Stop at the first failure; note whether it was opening the build, joining, accepting the ride, resuming, arriving or reopening, plus the visible status text. No recording needed.

A successful run passes the specific phones, browsers, network setup, and exact build used. If app switching keeps the original tab alive, that proves app switching on those phones, not deliberate tab closure. Record that distinction. Do not update the public game from this checklist; publication is separate.
