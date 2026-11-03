# Plan B — MCP browser + you act, Agent writes Playwright

Use this instead of Playwright codegen when Inspector recording stays empty.

## Roles

| Who | Does what |
|-----|-----------|
| **You** | Sign in, pick workspace, perform each UAT **DO** step in the **Cursor browser** tab the Agent opened |
| **Agent** | `browser_snapshot` after each step, updates `page-objects/` and `tests/b1-badge-templates-list.spec.ts` with real locators and assertions (**YOU SHOULD SEE**) |

## Session flow

1. Agent opens `https://eventupgrades.engagifii.in/login` (1440×900).
2. You: Email / Password / Sign In → **Select Workspace** → search **vsba** → Virginia School Boards Association.
3. You: **Badge templates** → open **New badge template 18** (or the template from today’s B1 run).
4. For each board step (B2.1.1, B2.1.2, …), you perform the action, then message: **`done B2.x.y`**.
5. Agent snapshots the page and commits the matching Playwright code for that step.

**One board line = one `test.step` + the same DO actions** (e.g. B2.1.1 hover + assert pencil; B2.1.2 click name + fill + Enter + assert saved). Nothing is implied or skipped.

## What to send after each step

```
done B2.3.1
```

Optional if something failed:

```
done B2.3.1 — logo uploaded, text did not move
```

## Test file

All board steps live in one serial test: `tests/b1-badge-templates-list.spec.ts`  
Steps we have not MCP-verified yet may use loose expects until you complete that step in Plan B.

## Assets (B2.3 / B2.5)

Put files in `test-assets/` when you have them:

- `uat-logo.png`
- `uat-background.jpg`

Or use any PNG/JPG during the session; Agent will wire `setInputFiles` paths after you confirm filenames.
