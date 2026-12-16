# Our Slice Christmas phone rehearsal

This is a quick test of the new private build, not a change to the live game.

## Before the test

- Use the verified combined game files only, after the owner has approved private staging and both testers can open the same revision. Do not use public Pages or the older private build to judge this fix.
- For final acceptance use two physical phones, one on Wi-Fi and the other on mobile data. An Android phone and an independent browser guest is a useful preliminary check, not the two-phone result.
- Use a disposable named game on each device. Do not restore, replace or share a real save. Share room codes only between the two current testers.

## One trip and one app switch

1. On both screens choose **Start Menu → Play together**. On the Android host choose **Create room · Tegan**. The other screen chooses **Join room · Kieran**, enters the code and taps **Join as Kieran**. If the first try stalls, leave it alone for the automatic retry; don’t start a second room.
2. Drive the HiAce together to a named destination. Check that both see the same arrival. Note the location, not the room code.
3. The host switches to another app for about 15 seconds while the guest leaves the game untouched. If the connection stays active, that is fine: on a real phone, app switching doesn’t always suspend the browser. If the game resumes in the same tab, check both names and the location. If the host sees Offline from a same-tab reload, use **Start Menu → Play together → Resume room · Tegan**, if offered. Don’t press **Create room** just to recover the old room.
4. Check that both still show the same location, and that neither player appears as the other. If any step fails, stop at that step and note what each screen showed. No recording, screenshots, room codes, or save export needed.

## How to record the result

- Record whether the run was two physical phones or phone plus browser, each browser name (for example, Chrome or Safari), whether they used separate networks, and the result of join, arrival and return to the same room. Mark recovery untested if the browser never actually interrupted the game.
- [58 browser checks](https://github.com/TeganDaweegan/Our-slice/actions/runs/49873653679) and [all four public browser pairings](https://github.com/TeganDaweegan/Our-slice/actions/runs/49873653639) passed on the same game files. The matrix job still recorded one local WebKit-only failure, and some earlier internet joins stalled. Automated checks do not replace the phone test, and phone acceptance does not itself authorize public release.
