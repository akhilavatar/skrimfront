# SkrimChat — Owner decisions

These are the owner's decisions (2026-12-11). **Every future fix must follow
them.** If a finding in `MASTER_TABLE.md` or `FINAL_REPORT.md` suggests
something different, this file wins.

| # | Topic | Decision | Rows it settles |
|---|---|---|---|
| 1 | Age | **18+ for the whole app.** Signup, the Terms text and every date-of-birth check use 18 as the minimum age. No 13+ mode, no parental-consent mode. | TRM-B06, ORB-B01, JRN-B48 (DOB editing) |
| 2 | Calls | **Option C:** direct (peer-to-peer / mesh) for 1:1 calls; LiveKit from 3–4 people. Add a TURN server in production later. | CALL-D01 (= option C), CALL-I01, CALL-B02 |
| 3 | Data retention default | **Keep forever until the user chooses** a shorter time (no 365-day default). | SET-B19 |
| 4 | Phone login and Google login | **Hide** both buttons until they really work. | TRM-B04 |
| 5 | Disappearing messages | **Hide** the option for now. | CON-B43 |
| 6 | Creator Tips / Premium / Subscriptions / Tickets | **Hide** until a real backend exists. | CRT-B04 |
| 7 | Admin | **Remove the `/admin` route** for now. | ADM-B01 |
| 8 | Game coins | **Fixed reward per level, shown before playing.** | GAM-D01 (= option B) |
| 9 | Terms text | **Needs lawyer approval before launch.** This is an owner task, not a code fix. | TRM-B12 |

## Notes for whoever fixes things
- "Hide" means: the button/screen is not shown and its route does not open;
  do not show a fake "coming soon" success. The code may stay for later.
- Calls: keep `callEngine.ts`'s public API unchanged (see `CLAUDE.md`).
  Until the TURN server exists, the TURN settings stay env-only
  (`VITE_TURN_*`), never hardcoded.
- Game coins: the per-level reward is part of the level design, so the
  generated tough-level budgets must be re-generated if it changes rules
  (see `CLAUDE.md`). Never show the total number of levels.
- Not decided here (still open): ORB-D01..D03 and WLD-D01..D03 are design
  problems (tap targets, overlap, contrast), not owner choices — they are
  fixed with fix batch 7 in `FINAL_REPORT.md`.
