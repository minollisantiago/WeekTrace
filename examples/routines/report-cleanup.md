# Daily report cleanup

Schedule once daily at an explicitly agreed UTC time, separately from reporting.
Copy and adapt this file into the deployment's ignored `routines/` directory.

- Run `weektrace cleanup` (or `node /absolute/path/to/dist/cli.js cleanup`).
- Preview manually with `--dry-run` before enabling automation.
- Use `--data-dir /runtime/root` for a nondefault runtime. Only its `weeks/`
  directory is cleaned; custom output directories are not traversed.
- Keep structured evidence and curated summaries. Never substitute broad filesystem
  deletion commands. The CLI retains the newest report and expires other generated
  HTML/Markdown pairs only after fourteen days by modification time.
- Report failures and partial deletions. On success summarize deleted file counts;
  if nothing changed, archive the current maintenance thread without mentioning users.
- Do not generate reports, edit application code, or modify other schedules.
