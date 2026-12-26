import { lineOf, SOURCES } from "./sources";

export interface GrowStep {
  label: string;
  /** what it takes, in files and lines */
  cost: string;
  says: string;
  /** what the agent is asked, and what it now answers */
  asked: string;
  answer: string;
  /** new files in the folder */
  adds: string[];
  /** the file on show */
  file: string;
  lang: "md" | "ts";
  code: string;
  /** the one line that changed */
  line?: number;
}

/** One project that grows a file at a time. `plico validate` and `plico eval` pass at every step */
export const STEPS: GrowStep[] = [
  {
    label: "Start",
    cost: "3 files",
    says: "Instructions, a tool and a model. That is a working agent.",
    asked: "Order A-1001 arrived broken.",
    answer: "Order A-1001 is refunded.",
    adds: ["agent.md", "plico.config.ts", "tools/issue-refund.tool.ts"],
    file: "agent.md",
    lang: "md",
    code: SOURCES.agent,
  },
  {
    label: "Ask me first",
    cost: "1 line",
    says: "One line in the tool, and it waits for your yes.",
    asked: "Order A-1001 arrived broken.",
    answer: "Refund order A-1001?",
    adds: [],
    file: "tools/issue-refund.tool.ts",
    lang: "ts",
    code: SOURCES.asks,
    line: lineOf("asks", "approval:"),
  },
  {
    label: "Teach it a policy",
    cost: "1 file",
    says: "A skill is Markdown too. The agent reads it when a request needs it.",
    asked: "I bought it 40 days ago.",
    answer: "Refunds end after 30 days. I can offer a repair.",
    adds: ["skills/refund-policy/SKILL.md"],
    file: "skills/refund-policy/SKILL.md",
    lang: "md",
    code: `---
description: Decide if an order can be refunded.
---
# Refund policy

- Refund items that arrived broken.
- After 30 days, offer a repair instead.`,
  },
  {
    label: "Test it",
    cost: "2 files",
    says: "The case, and the steps to replay. It needs no model and no API key.",
    asked: "plico eval",
    answer: "Passed. It waits for a person before it refunds.",
    adds: ["evals/refund-held.md", "evals/refund-held.script.json"],
    file: "evals/refund-held.md",
    lang: "md",
    code: `---
expect:
  status: waiting
---
- Waits for a person before it refunds`,
  },
  {
    label: "Add a second agent",
    cost: "1 file, 1 line",
    says: "Name it in agent.md, and the first agent can hand it work.",
    asked: "Where is order A-1003?",
    answer: "I asked the orders agent. It arrived on Monday.",
    adds: ["agents/orders.md"],
    file: "agents/orders.md",
    lang: "md",
    code: `---
description: Looks up what happened to an order.
tools: []
---
# Orders

Answer one question about an order in two sentences.`,
  },
];

/** Every file of the finished project, in the order it was added */
export const FILES = STEPS.flatMap(({ adds }, step) => adds.map((path) => ({ path, step })));
