# Token Map

<img src="banner.jpg" alt="Token Map: see where your tokens go, then stop the waste." width="100%">

**See where your Claude tokens go. Then stop the waste.**

Token Map is a Claude plugin with an interactive dashboard. It shows where your tokens go on every API key you use through [API Looper](https://github.com/youssefjalloul-inova/api-looper), and on your Claude plan (the Claude app, Cowork and Claude Code). It splits the spend by project, builder, model and part of Claude. It finds the waste and gives you prompts that fix it.

Built by [Youssef Jalloul](https://youssefjalloul.com). Free and open source (MIT).

## What it shows

| View | What you see |
|---|---|
| **Projects** | A card per project: builders on, agents, pull requests merged, pieces done, tokens. An "All projects" card with the totals. A structure diagram for each project: people, builders, agents and code parts. |
| **Where the API went** | A flow from your API key to each project to what the tokens did. Spend per builder, per day and per backlog piece. |
| **Claude plan** | What fills each chat: instructions, connectors, files and commands, the conversation, web research, subagents. Which kind of token: re-read context, new context, replies. Claude app vs Cowork vs Claude Code. |
| **Waste** | Re-sent history, answers cut off at the output limit, repeat calls and test pings, with every call on a chart. |
| **Fixes to copy** | A ready prompt for each fix. Copy it into a chat and Claude does the work. A fix check shows what is live. |

Filters: source (all, API keys, Claude plan), API provider, project, model, outcome, last day, week or month, and from-to dates. Tap any chart to filter the whole page.

## Install

1. Download [`token-map.plugin`](token-map.plugin) from this folder and add it to Claude as a plugin.
2. For API numbers, install [API Looper](https://github.com/youssefjalloul-inova/api-looper). It keeps a usage log on your computer.
3. Connect the Claude desktop app to your computer, so Claude can read that log.
4. In any chat, say **"token map"**. The first run asks for your projects and makes your dashboard.

## Skills

| Command | What it does |
|---|---|
| `/token-map` | Builds or refreshes your dashboard and names your top 3 fixes |
| `/check-token-fixes` | Checks which fixes are live and updates the fix check |
| `/fix-resent-history` | Adds four rules so API calls send a summary, not the whole thread |
| `/slim-claude-session` | Shows what loads into your chats and what to switch off |

## Where the numbers come from

- **API keys:** the API Looper usage log, one line per call. Any provider works: Anthropic, OpenAI, Kimi, OpenRouter, DeepSeek, Gemini.
- **Builders:** your scheduled tasks, and the "API: N calls, N tokens" lines builders write in each repo's progress log.
- **Projects:** each repo's backlog, decisions, agents and code parts.
- **Claude plan:** the measured usage of each chat you refresh from, and Claude Code's session logs on your computer.

Cloud scheduled runs on the Claude plan don't report their tokens, so Token Map doesn't show them. It never guesses a number.

## Privacy

Everything runs in your own Claude. Your dashboard is private to you until you share it. Anyone you share it with can read its attached data files.

## License

MIT
