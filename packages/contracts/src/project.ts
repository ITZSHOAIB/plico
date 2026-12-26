import type { McpServerConfig } from "./mcp.js";
import type { JsonSchema, ToolInputSchema } from "./tools.js";

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  path: string;
  message: string;
  severity: ValidationSeverity;
  /** 1-based line in `path`, when the issue points at one. */
  line?: number;
}

/** Plico's built-in model tools over the artifact workspace. */
export type ArtifactToolName =
  | "list_files"
  | "read_file"
  | "write_file"
  | "edit_file"
  | "search_files"
  | "delete_file"
  | "move_file";

export interface ProjectConfig {
  schemaVersion: number;
  name: string;
  description?: string;
  template?: string;
  /** The agent or workflow a run starts with when the caller selects none. Defaults to `main`. */
  entry?: string;
  /** MCP sources with explicit tool allowlists. Config loading never connects to them. */
  mcpServers?: Record<string, McpServerConfig>;
  artifacts?: {
    access: "read-write" | "read-only" | "off";
    /**
     * The artifact tools offered to the model, before access narrows them. Defaults to
     * `list_files`, `read_file`, `write_file` and `edit_file`.
     */
    tools?: ArtifactToolName[];
  };
  model?: {
    provider: string;
    name: string;
    /** Endpoint for `openai-compatible` (and `openai`). */
    baseURL?: string;
    /** Environment variable holding the API key. Defaults to the provider's usual variable. */
    apiKeyEnv?: string;
    maxSteps?: number;
    retries?: number;
    retryDelayMs?: number;
    /** The model's context window in tokens. Defaults to Plico's catalog of known models. */
    contextWindow?: number;
  };
  /** Context compaction for long threads and tool loops. On by default. */
  compaction?: {
    enabled?: boolean;
    /** The share of the context window that triggers compaction. Defaults to 0.85. */
    threshold?: number;
    /** The `provider:model` that writes summaries. Defaults to the agent's model. */
    model?: string;
  };
  /**
   * Budgets that stop a run cleanly, counted over the root run and every child run. No defaults.
   * Time waiting for an approval does not count.
   */
  limits?: {
    /** Input plus output tokens across model calls and summaries. */
    maxTokens?: number;
    /** Milliseconds the run may spend in model calls, tools and workflow steps. Waits and downtime do not count. */
    maxDurationMs?: number;
  };
  /** Shape of the input the agent accepts. `input` in `agent.md` overrides it. */
  input?: ToolInputSchema;
  /** Shape of the structured result the agent returns. `output` in `agent.md` overrides it. */
  output?: ToolInputSchema;
  execution?: { leaseMs?: number };
  /** Thread naming. `keywords` is the default; `model` asks the configured model to write titles. */
  threads?: { title?: "keywords" | "model" };
  /** Eval settings. `judge` is the `provider:model` that grades criteria, rubrics and factuality. */
  evals?: { judge?: string };
  approvals?: {
    default?: "none" | "required";
    timeoutMs?: number;
    tools?: Record<string, "none" | "required">;
  };
}

/** What the default export of `providers/<name>.ts` receives. It returns an AI SDK language model. */
export interface ProviderInput {
  model: string;
  /** The value of the variable named by `model.apiKeyEnv`, when the config names one. */
  apiKey?: string;
  baseURL?: string;
}

/** The agent's declared run schemas as JSON Schema, served by `GET /v1/schemas`. */
export interface AgentSchemas {
  input?: JsonSchema;
  output?: JsonSchema;
}

export interface LoadedProject {
  root: string;
  configPath: string;
  config: ProjectConfig;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  project?: LoadedProject;
}
