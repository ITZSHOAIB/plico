export const MODELS = [
  { id: "anthropic", label: "Anthropic", lines: ['name: "claude-sonnet-5-5"'] },
  { id: "openai", label: "OpenAI", lines: ['name: "gpt-5"'] },
  { id: "google", label: "Google", lines: ['name: "gemini-3.5-flash"'] },
  {
    id: "ollama",
    label: "Ollama",
    provider: "openai-compatible",
    lines: [
      'name: "llama3.2"',
      'baseURL: "http://localhost:11434/v1"',
      'apiKeyEnv: "OLLAMA_API_KEY"',
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    provider: "openai-compatible",
    lines: [
      'name: "anthropic/claude-sonnet-5-5"',
      'baseURL: "https://openrouter.ai/api/v1"',
      'apiKeyEnv: "OPENROUTER_API_KEY"',
    ],
  },
];

export const configFor = ({ id, provider, lines }: (typeof MODELS)[number]) =>
  `export default defineConfig({
  schemaVersion: 1,
  name: "Refund Agent",
  model: {
${[`provider: "${provider ?? id}"`, ...lines].map((line) => `    ${line},`).join("\n")}
  },
});`;
