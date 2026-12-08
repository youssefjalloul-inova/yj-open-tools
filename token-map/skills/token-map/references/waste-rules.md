# Waste flags

| Flag | How it is found | Counted as waste | Fix to suggest |
|---|---|---|---|
| resent | Within 5 minutes of a call over 5K input, the next call's input is at least the old input plus 80% of the old output. History was sent again. | The old input size | Send a short summary and only the files the task needs. Start a fresh call per sub-task. |
| capped | Output equals a round max_tokens limit (4,000, 8,000, 16,000, 32,000 and similar). The answer was likely cut off. | Not counted; shown as "at risk" | Ask for big files in parts, or set max_tokens to fit once. A cut-off answer often gets run again. |
| duplicate | Same model and same input size as the call before, within 2 minutes. | The whole call | Check for retries in loops; cache the first answer. |
| ping | Input ≤ 20 and output ≤ 10. A connection test. | The whole call | Test once per session. |

Not waste: a model the user picked on purpose (for example, the top model for all development work). Report it, don't count it as waste.

## Claude app side

Big parts in an app session and their fixes:
- Tools + MCP: many connectors load tool lists. Turn off connectors a project doesn't use.
- Skills: keep the library dormant and load skills through the skill router.
- File reads and tool output: read parts of big files, not whole files; send heavy reads to API Looper with input_files.
- Long chats: start a new chat per task so old context does not ride along.
