---
"@plico-ai/runtime": patch
---

Scripted `artifact.write` steps now write like a tool's `ctx.artifacts.write`. In a thread they continue the thread's workspace and versions instead of starting over in each run, invalid paths and content over 1 MiB fail the run, and each snapshot counts every file in the workspace.
