---
"@plico-ai/core": patch
"@plico-ai/runtime": patch
"@plico-ai/cli": patch
"create-plico": patch
---

Eval cases can check that a tool was denied: `expect.denied` names the tools, and passes only when an approval decision denied them. `status: failed` alone also passes when the tool has lost its approval gate. Names under `expect` in a `.script.json` file can now be a single name as well as a list, as in Markdown cases.
