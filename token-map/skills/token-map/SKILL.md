---
name: token-map
description: Builds and refreshes the Token Map dashboard and explains where Claude tokens go — on each API key (through API Looper) and on the Claude plan (Claude app, Cowork, Claude Code) — by project, builder, model and part of Claude, plus the biggest waste. Use when the user says "token map", "refresh the token map", "where did my tokens go", "token usage by project", "which builder spent my API" or "what is wasting tokens".
---

# Token Map

Show the user where their tokens go and keep their Token Map dashboard current. Use short, plain sentences.

## Files in this plugin

- `scripts/`: `build_token_map.py` (API Looper log → calls with waste flags), `parse_builder_api_logs.py` (builders' "API: N calls, N tokens" lines), `build_projects.py` (projects, builders, attribution), `add_plan_session.py` (one measured Claude-plan chat), `parse_claude_code.py` (Claude Code session logs).
- `dashboard/`: the page (`index.html`, `calcs.js`, `charts.js`, `ui.js`, `projects.js`, `plan.js`) for a Data (dashboard) artifact.
- `references/config.json`: the user's projects, repos, the dashboard slug once made, and which builder used an API key on which days. `references/builders_in.json`: builder list (rebuilt each refresh). `references/waste-rules.md`.

Copy `config.json` and `builders_in.json` into a work folder and edit the copies. Never write inside the plugin folder.

## First run

1. Ask the user for their projects (name, GitHub repo, one line on what it is, who works on it), unless their messages or memory already say. Fill `config.json`.
2. Make the dashboard: create a Data artifact titled "Token Map". Write `files/<name>` for each file in `dashboard/` and `dash/meta` {title: "Token Map"}. Tell the user the slug and save it in their copy of config.json (`dashboard_slug`) so later runs reuse it.

## Refresh

1. **API log.** Get folder access to `~/.api-looper` on the user's computer with the device tools. Stage `usage.jsonl`. Run `build_token_map.py <usage.jsonl> <work>/api_calls.json --tz-hours <user's UTC offset>`. Every provider in the log (Anthropic, OpenAI, Kimi, OpenRouter, DeepSeek, Gemini...) shows up in the dashboard's API filter with no extra setup. No API Looper log: skip the API part and say so.
2. **Builders.** If the session has `list_triggers`, read all scheduled tasks and write `<work>/builders_in.json`: one entry per builder-type task with project, builder, lane, `kind` ("API key" if it runs on an API key, else "Claude plan"), `on`, schedule in words.
3. **Repos.** For each project, attach the repo (read access) and shallow-clone it under `repos_root`, one at a time. Then run `parse_builder_api_logs.py <work>` and `build_projects.py <work>`.
4. **Claude plan.** Invoke the `explain-usage` skill to get this chat's measured usage JSON, then run `add_plan_session.py <plan log> <work>/plan_sessions.json '{"date","surface","project","session","usage":<that JSON>}'`. Keep the plan log on the user's computer (`~/.token-map/plan_sessions.jsonl`). If `~/.claude/projects` exists on a connected computer, stage recent session files and run `parse_claude_code.py` into the same log first. Cloud scheduled runs on the plan don't report tokens: say so, never guess them.
5. **Publish.** Upload each JSON file to the dashboard with `upload_asset`. Write or update `datasets/<id>` for `api_calls`, `projects`, `builders`, `api_pieces`, `plan_sessions` (and `fixes` if the check-token-fixes skill made it): `{title, description, source: {kind: "file", url, name, format: "json"}, updated: {at: <UTC now>, by: "Claude"}}`. Then read the user's `check` and `runs` documents and fix what they report.
6. **Report.** Total API tokens and the top project. Claude-plan effective tokens and the biggest part. The top 3 waste types with token counts and one fix each (`references/waste-rules.md`). The dashboard link.

## The dashboard

- Source switch: All sources, API keys (with a filter per API provider), Claude plan.
- Tabs: Projects (cards, an All projects card, structure diagrams, API vs plan per project), Where the API went (flow, builders, days, costliest pieces), Waste, Fixes to copy, Over time, Calls, Claude plan.
- Filters: project, model, outcome, last day / week / month, from and to dates. Every chart filters on tap.
