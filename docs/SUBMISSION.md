# Submission checklist

Deadline: Wed 9 Dec 2026 23:59 UTC. Target: 12:00 UTC.

- [ ] DoraHacks registration uses the same email as the CMC account, and the Startup plan is active.
- [x] Keyed run: `pnpm evidence && pnpm seed:demo && pnpm replay`, then run the tests and refresh the README numbers.
- [x] WebSocket transcript is in the evidence folder.
- [ ] `pnpm test && pnpm typecheck && pnpm check:secrets` pass.
- [ ] Repo is public, MIT, no secrets. CI is green.
- [ ] {{LIVE_URL}} and {{DEMO_VIDEO_URL}} are filled in.
- [ ] Live link works without login; `pnpm i && pnpm demo` works offline after install.
- [ ] Video is under 2 minutes and shows real data.
- [ ] Findings come from a real run ([findings.md](findings.md)).
- [ ] API feedback still reproduces ([API_FEEDBACK.md](API_FEEDBACK.md)).
- [ ] X post with #BuildwithCMC, the BUIDL link and the video link: {{X_POST_URL}}
- [ ] BUIDL submitted on DoraHacks, track Markets and Trading Tools: {{BUIDL_URL}}
