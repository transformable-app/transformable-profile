# Gemini CLI planning and review

Use Gemini CLI for planning before substantive implementation and for review before handoff. Run it from the repository root.

## Project rules

- Read `AGENTS.md` first and treat it as the authoritative project policy.
- Read `README.md` for project architecture and setup, then any task-specific guide in `docs/`.
- Preserve unrelated changes and existing functionality.
- Keep credentials and environment secrets outside prompts and repository files.

## Setup

Install the official CLI if it is not already available:

```sh
npm install --global @google/gemini-cli
gemini --version
```

Start Gemini from this directory:

```sh
gemini
```

On first use, trust this project directory at the workspace prompt and sign in using the supported Google sign-in flow. Keep credentials outside this repository. Check loaded context with `/memory show` when needed.

## Planning

Before substantive implementation, ask Gemini for a plan:

```sh
gemini --approval-mode=plan --prompt 'Plan this task: <task>. Read AGENTS.md, README.md, relevant task guidance, and the affected code. Return affected files, implementation steps, Payload access-control and data-integrity risks where relevant, and focused validation. Do not implement changes.'
```

Replace `<task>` with the actual requirements and constraints. Give Gemini the nearest reference files and expected behavior. Check the plan against the code and resolve material gaps before making changes. Do not launch another Gemini process from inside a Gemini session; within Gemini, use `/plan <task>` instead.

## Review

After implementation and focused validation, ask Gemini to review the changes:

```sh
gemini --approval-mode=plan --prompt 'Review the current changes. Read AGENTS.md, git status --short, git diff, and git diff --cached. Inspect relevant untracked files and surrounding code. Report actionable bugs, regressions, access-control issues, and missing tests. Include severity, file, line, and reasoning. Do not edit files. State explicitly if there are no findings.'
```

For committed changes, provide the exact base and head revisions. Check each finding against the code, fix confirmed problems within scope, and run relevant validation after fixes. Request another focused review after material fixes. Report unresolved findings and validation limits at handoff. Treat Gemini output as advice, not proof.

## Execution and troubleshooting

- Start Gemini from the repository root so project guidance and changed files are in its workspace.
- Run application commands from their prescribed directories. Use `--approval-mode=plan` for headless planning and review. Do not use `--yolo` or auto-edit mode.
- If Gemini reports that `GEMINI_API_KEY` is missing, that alone does not prove the user is signed out. Use the environment's approved execution and authentication flow; do not ask for or expose secrets, rotate keys, or change auth settings without authorization.
- Plan mode can deny shell commands, scripts, or Git inspection. If inspection is denied, provide Gemini with sanitized status, diffs, and relevant code. Do not broaden permissions to bypass these limits.
- Exclude `.env` files, tokens, keys, raw authentication settings, credential output, and raw database rows from supplied context.
- Wait for a substantive response before reporting planning or review as complete. If a run hangs or returns only blank output, stop it cleanly. Report partial reviews, exact blockers, and omitted steps honestly.

## Validation

Follow the validation commands required by `AGENTS.md` and the task-specific guide. Available project commands include:

- `pnpm generate:types` after Payload schema changes.
- `pnpm generate:importmap` after adding or changing admin components.
- `pnpm lint` for lint checks.
- `pnpm test:int` and `pnpm test:e2e` for the corresponding test suites when required by the task.
- `pnpm build` for a production build when appropriate.

For Payload changes, check access control, transaction handling in hooks, generated types, and admin import maps where relevant. If Gemini cannot run, report the exact blocker and the omitted planning or review step.

## References

- [Official installation guide](https://geminicli.com/docs/get-started/installation/)
- [Authentication guide](https://geminicli.com/docs/get-started/authentication/)
- [Plan mode](https://geminicli.com/docs/cli/plan-mode/)
- [Configuration reference](https://geminicli.com/docs/reference/configuration/)
