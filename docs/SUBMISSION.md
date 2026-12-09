# Submission checklist

Deadline: Wed 9 Dec 2026 23:59 UTC. Target: 12:00 UTC.

- [ ] DoraHacks registration uses the same email as the CMC account, and the Startup plan is active.
- [x] Keyed run: `pnpm evidence && pnpm seed:demo && pnpm replay`, then run the tests and refresh the README numbers.
- [x] WebSocket transcript is in the evidence folder.
- [x] `pnpm test && pnpm typecheck && pnpm check:secrets` pass.
- [x] Repo is public, MIT, no secrets. CI is green.
- [x] Demo video URL is filled in: https://youtu.be/YVd37cIOP1c
- [x] Live link works without login; `pnpm i && pnpm demo` works offline after install.
- [x] Video (2 min 35 s) shows real data from the dated scan, MCP and WebSocket evidence.
- [x] Findings come from a real run ([findings.md](findings.md), [7 Dec snapshot](evidence/snapshot-2026-12-07T11-01-06Z/SUMMARY.md)).
- [ ] API feedback still reproduces ([API_FEEDBACK.md](API_FEEDBACK.md)).
- [x] X post with #BuildwithCMC, the BUIDL link and the video link, positive about the CMC API (DoraHacks requires it): https://x.com/Ikhwanhsn/status/2130653566851543376
- [x] BUIDL submitted on DoraHacks, track Markets and Trading Tools, text from [BUIDL.md](BUIDL.md): https://dorahacks.io/build/53850
- [ ] Form: 18+ confirmed, team (solo) filled in. The BUIDL shows in the public list afterwards.
