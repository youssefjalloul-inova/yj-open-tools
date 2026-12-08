---
name: check-token-fixes
description: Checks which token fixes are live by reading the API Looper usage log (project tags, stop reasons, auto-continue lines, no test pings, no repeats) and the user's API-briefing rules, then updates the Fix check table on the Token Map. Use when the user says /check-token-fixes, "did the fixes work", "check the fixes" or "are the token fixes live".
---

# Check the token fixes

Use short, plain sentences.

1. **Usage log.** Stage `~/.api-looper/usage.jsonl`. Look at lines since the newest change the user made:
   - project tags live: lines have `project`;
   - auto-continue live: lines have `stop`, and `continuation` lines appear after cut-off answers;
   - ping fix live: no calls with input ≤ 20 and output ≤ 10;
   - repeat fix live: no same-model, same-size calls within 2 minutes.
   No new lines since the last check: say nothing can be measured yet.
2. **Briefing rules.** Read the skill or instructions that brief API calls. The four rules from fix-resent-history must be there.
3. **Code changes.** If the user changed their API Looper fork, list its branches, say which are merged, and run `node --test`.
4. **Chats.** slim-claude-session is advice only: ask which connectors they switched off.
5. **Dashboard.** Write `fixes.json` rows `{n, fix, card, status, where, tests, next}` with status `live`, `built, not live` or `advice only`. Upload it and update the `fixes` dataset.
6. **Report.** One line per fix: status and next step. Then the one thing to do first.
