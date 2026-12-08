---
name: slim-claude-session
description: Estimates what loads into a Claude chat (connectors and tools, skills, memory) and lists what to switch off to save tokens, without changing settings. Use when the user says /slim-claude-session, "make my chats lighter", "what loads in my context" or asks why app sessions use so many tokens.
---

# Make Claude chats lighter

Connectors, tool definitions, skill lists and memory load into every chat before the user types.

## Steps
1. Look at what is loaded in this chat: each connector and how many tools it brings, deferred tool lists, the skill list and any skill bodies loaded, memory, and the system prompt.
2. Estimate tokens for each part at about 4 characters per token. Round to the nearest 100. Say these are estimates.
3. List connectors the user rarely needs for their main work, and skills that load in full instead of through a skill router.
4. Give a short ranked list: what to switch off, and the tokens each saves. Use a small table.
5. Don't change any settings, connectors or skills yourself. Tell them where they can switch them off in plain words, without guessing menu paths.
6. Offer to log this session on the Token Map with the token-map skill.

Use short, plain sentences.
