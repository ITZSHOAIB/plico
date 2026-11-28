import { ARTIFACT_TOOL_NAMES, normalizeInputSchema } from "@plico-ai/core";
import type { DeclaredTool, ToolDefinition } from "../types/index.js";
import {
  deleteFile,
  editFile,
  listFiles,
  moveFile,
  readFile,
  searchFiles,
  writeFile,
} from "./artifact-model-tool-operations.js";

const source = "plico:artifacts";
const maxListLimit = 1000;
const maxReadLimit = 1000;

export async function createArtifactModelTools(): Promise<DeclaredTool[]> {
  return Promise.all([
    createDeclaredTool({
      name: "list_files",
      description:
        "List artifact files in the current workspace. Optionally filter paths with a glob pattern. Results are ordered by path and paginated.",
      inputSchema: {
        type: "object",
        properties: {
          glob: { type: "string", minLength: 1, maxLength: 1024 },
          offset: { type: "integer", minimum: 0 },
          limit: { type: "integer", minimum: 1, maximum: maxListLimit },
        },
        additionalProperties: false,
      },
      capabilities: ["artifacts:read"],
      approval: { required: false },
      handler: async (input, { artifacts }) =>
        handleArtifactTool(() => listFiles(input, artifacts)),
    }),
    createDeclaredTool({
      name: "read_file",
      description:
        "Read a text artifact from the current workspace by line range. Binary artifacts return metadata only. Each response is capped at 32 KiB.",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", minLength: 1, maxLength: 1024 },
          offset: { type: "integer", minimum: 1 },
          limit: { type: "integer", minimum: 1, maximum: maxReadLimit },
        },
        required: ["path"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:read"],
      approval: { required: false },
      handler: async (input, { artifacts }) => handleArtifactTool(() => readFile(input, artifacts)),
    }),
    createDeclaredTool({
      name: "write_file",
      description:
        "Create or overwrite a text artifact in the current workspace. Writes are versioned. Content is limited to 1 MiB.",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", minLength: 1, maxLength: 1024 },
          content: { type: "string" },
          mimeType: { type: "string", minLength: 1 },
        },
        required: ["path", "content"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:write"],
      approval: { required: false },
      handler: async (input, { artifacts }) =>
        handleArtifactTool(() => writeFile(input, artifacts)),
    }),
    createDeclaredTool({
      name: "edit_file",
      description:
        "Replace exact text in a text artifact. The old text must match once unless replaceAll is true. Writes are versioned.",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", minLength: 1, maxLength: 1024 },
          old: { type: "string", minLength: 1 },
          new: { type: "string" },
          replaceAll: { type: "boolean" },
        },
        required: ["path", "old", "new"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:write"],
      approval: { required: false },
      handler: async (input, { artifacts }) => handleArtifactTool(() => editFile(input, artifacts)),
    }),
    createDeclaredTool({
      name: "search_files",
      description:
        "Search text artifacts line by line with an RE2 regular expression (no lookaround or backreferences). Matching is case-sensitive unless caseSensitive is false. Optionally filter paths with a glob. Returns at most 100 matches, each line cut to 200 characters.",
      inputSchema: {
        type: "object",
        properties: {
          pattern: { type: "string", minLength: 1, maxLength: 1024 },
          glob: { type: "string", minLength: 1, maxLength: 1024 },
          caseSensitive: { type: "boolean" },
        },
        required: ["pattern"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:read"],
      approval: { required: false },
      handler: async (input, { artifacts }) =>
        handleArtifactTool(() => searchFiles(input, artifacts)),
    }),
    createDeclaredTool({
      name: "delete_file",
      description:
        "Delete an artifact from the current workspace. The deletion is versioned, and earlier versions stay in the workspace history.",
      inputSchema: {
        type: "object",
        properties: { path: { type: "string", minLength: 1, maxLength: 1024 } },
        required: ["path"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:write"],
      approval: { required: false },
      handler: async (input, { artifacts }) =>
        handleArtifactTool(() => deleteFile(input, artifacts)),
    }),
    createDeclaredTool({
      name: "move_file",
      description:
        "Move or rename an artifact. Fails when the target exists unless overwrite is true. Versioned like a write.",
      inputSchema: {
        type: "object",
        properties: {
          from: { type: "string", minLength: 1, maxLength: 1024 },
          to: { type: "string", minLength: 1, maxLength: 1024 },
          overwrite: { type: "boolean" },
        },
        required: ["from", "to"],
        additionalProperties: false,
      },
      capabilities: ["artifacts:write"],
      approval: { required: false },
      handler: async (input, { artifacts }) => handleArtifactTool(() => moveFile(input, artifacts)),
    }),
  ]);
}

async function handleArtifactTool(operation: () => Promise<unknown>): Promise<unknown> {
  try {
    return await operation();
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

async function createDeclaredTool(definition: ToolDefinition): Promise<DeclaredTool> {
  if (!ARTIFACT_TOOL_NAMES.includes(definition.name as (typeof ARTIFACT_TOOL_NAMES)[number]))
    throw new Error(`Unknown built-in artifact tool: ${definition.name}`);
  const schema = await normalizeInputSchema(definition.inputSchema, source, source);
  return {
    ...definition,
    source,
    inputSchema: schema.jsonSchema,
    validateInput: async (input) => {
      const result = await schema.parse(input);
      return result.success ? undefined : result.error;
    },
    parseInput: schema.parse,
  };
}
