---
name: reports
description: Display a console report after every prompt and persist a record of each prompt's changes.
---

# Prompt completion reports

After completing every user prompt, perform both steps below before responding:

1. Append one entry to `.claude/skills/reports/records.md` (create the file if needed). Never overwrite or remove earlier entries.
2. Display the same entry in the console/output so the user can see the result immediately.

Do this for every outcome, including no changes, partial completion, or failure. Record only actions that actually occurred. If the record cannot be saved, report that limitation explicitly; do not claim it was saved.

## Record format

Use one Markdown entry per prompt, appended in chronological order:

```markdown
## <timestamp> — <short prompt summary>
- Status: success | partial | no changes | failed
- Changes: <each changed file and a concise description, or "None">
- Checks: <checks performed and results, or "Not run">
- Issues: <remaining errors/limitations, or "None">
```

Include every file changed for the prompt and briefly describe each result. A prompt with multiple independent changes still gets one entry listing all of them. Do not invent a timestamp, test result, file change, or success status.

## Console output

Print the completed record after attempting to append it. Keep it concise, but include status, changed files/results, checks, and any issue saving the record.
