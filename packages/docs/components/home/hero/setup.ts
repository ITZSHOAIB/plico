/** What the visitor can change about the agent in the opening, and what each choice writes */
export interface Setup {
  job: number;
  model: number;
  asks: boolean;
}
export type Choice = keyof Setup;

export const JOBS = [
  {
    name: "Refund Agent",
    you: "You help with refunds.",
    tool: "issue_refund",
    request: "Order A-1001 arrived broken.",
    asks: "Refund order A-1001?",
    done: "Order A-1001 is refunded.",
  },
  {
    name: "Ticket Agent",
    you: "You turn requests into tickets.",
    tool: "create_ticket",
    request: "The office VPN is down.",
    asks: "Open a ticket for the VPN?",
    done: "The VPN ticket is open.",
  },
  {
    name: "On-call Agent",
    you: "You help the person on call.",
    tool: "restart_service",
    request: "Checkout is slow. Restart it.",
    asks: "Restart checkout?",
    done: "Checkout is running again.",
  },
];

export const MODELS = [
  { label: "Claude", name: "claude-sonnet-5-5" },
  { label: "GPT", name: "gpt-5" },
  { label: "Gemini", name: "gemini-3.5-flash" },
];

/** The words in the file that a choice stands for */
export const written = ({ job, model, asks }: Setup, choice: Choice) =>
  choice === "job" ? JOBS[job].name : choice === "model" ? `"${MODELS[model].name}"` : String(asks);

/** The file each choice is written in: agent.md, plico.config.ts or the tool */
export const FILE_OF: Record<Choice, number> = { job: 0, model: 1, asks: 2 };

/** The next option, for a visitor who clicks a value */
export const turn = (setup: Setup, choice: Choice): Setup =>
  choice === "asks"
    ? { ...setup, asks: !setup.asks }
    : {
        ...setup,
        [choice]: (setup[choice] + 1) % (choice === "job" ? JOBS : MODELS).length,
      };
