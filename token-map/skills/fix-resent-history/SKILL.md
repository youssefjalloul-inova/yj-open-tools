---
name: fix-resent-history
description: Adds four rules to the user's API-delegation skill or instructions so delegated calls send a short summary and files instead of re-sending whole history. Use when the user says /fix-resent-history, "stop re-sending history", "cut re-sent context" or the Token Map shows re-sent history as a top waste.
---

# Fix re-sent history

Follow-up API calls often re-send the earlier input and answer in full. This is a rules change, not a code change.

1. Find the skill or project instructions that tell Claude how to delegate work to an API (for example an "api-first" skill, or a CLAUDE.md section about API Looper). Read its current text.
2. Propose edits that add:
   - **Summary, not thread.** Every delegated call gets a short summary of earlier steps (under 300 words), never the full conversation.
   - **Files, not pasted text.** Pass files with `input_files` instead of pasting their text.
   - **One fresh call per sub-task.**
   - **Quote, don't re-paste.** Never paste a previous answer back in full. Quote only the part to change.
3. For a skill, propose the change with the skill proposal tool so the user can save it. For a file in a repo, open a pull request. Change nothing else.
