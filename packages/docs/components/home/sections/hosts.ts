const open = `const plico = await createPlico({
  projectRoot: "./refund-agent",
  databasePath: "./plico.sqlite",
});
// from your own session, never from an id the browser sends
const scope = (request) => ({ userId: readSession(request).userId });
`;

/** The same few lines in each server: your login first, then Plico */
export const HOSTS = [
  { label: "Express", code: `${open}\napp.use("/plico", requireLogin, plico.node({ scope }));` },
  {
    label: "Hono",
    code: `${open}
const handler = plico.fetch({ scope, basePath: "/plico" });
app.all("/plico/*", requireLogin, (c) => handler(c.req.raw));`,
  },
  {
    label: "Next.js",
    code: `// app/plico/[...path]/route.ts
${open}
const handler = plico.fetch({ scope, basePath: "/plico" });

export const GET = handler;
export const POST = handler;
export const PATCH = handler;`,
  },
];
