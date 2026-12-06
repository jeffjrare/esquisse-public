# Release log

A hand-kept ledger of the shape a project writes before it has `docs/RELEASES.md`. Commit cells are
placeholders the suite replaces with the commits of the throwaway repository it builds.

## Right now
| Store | Live | In review | Next up | Since (notes baseline) |
|---|---|---|---|---|
| Google Play | 1.2.14 · 28677986 · {{E}} | — | 1.2.15 · 29263950 · {{H}} — built, held for the batch | {{E}} |
| App Store | 1.2.10 · 28066118 · {{A}} | 1.2.13 · 28654893 · {{D}} (resubmitted 2026-12-01 after a 5.6 rejection) | 1.2.15 · 29263860 · {{H}} on TestFlight — held; never while 1.2.13 is in review | {{D}} once 1.2.13 is live |

## Owed on the next store build
| Check | Store | Close with |
|---|---|---|
| The full-screen menu clears the status bar, and the sign-out button sits above the gesture bar | both | /esq:land docs/plans/2026-11-28-menu-full-screen.md --from 5 |
| Two accounts: turn the first off, restart, the second stays active and its test push arrives | Android | /esq:land docs/plans/2026-11-07-pushes-astray-fixes.md --from 3 |
| The review sheet appears at the twentieth entry on an account at least fourteen days old | Android | — |

## Google Play (managed publishing on)
| Version | versionCode | main | Built | State |
|---|---|---|---|---|
| 1.2.15 | 29263950 | {{H}} | 2026-12-05 | built — held |
| 1.2.14 | 28677986 | {{E}} | 2026-11-28 | live 2026-11-29 |
| 1.2.13 | 28654952 | {{D}} | 2026-11-28 | live (superseded) |
| 1.2.12 | 28601525 | {{C}} | 2026-11-27 | skipped |
| 1.2.6 | — | — | 2026-11-12 | skipped (crashed at launch, internal only) |

## App Store (manual release)
| Version | Build | main | Built | State |
|---|---|---|---|---|
| 1.2.15 | 29263860 | {{H}} | 2026-12-05 | internal (TestFlight), held |
| 1.2.14 | 28829118 | {{G}} | 2026-11-30 | internal, skipped |
| 1.2.13 | 28654893 | {{D}} | 2026-11-28 | in review — rejected 5.6 2026-12-01, resubmitted same day |
| 1.2.10 | 28066118 | {{A}} | 2026-11-21 | live |
| 1.2.7 | 27520923 | — | 2026-11-15 | live 2026-11-21 (superseded) |
