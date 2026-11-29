// Serves the example host page. Node strips the types from src/, so there is nothing to build.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";

const root = new URL("..", import.meta.url);
const files = [
  "examples/host.html",
  "examples/samples.html",
  "src/index.ts",
  "src/figure.ts",
  "src/explorer.ts",
  "src/frame.ts",
  "src/guide.ts",
  "src/web.ts",
];
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const path = request.url === "/" ? files[0] : (request.url ?? "").slice(1);
  if (!files.includes(path)) {
    response.writeHead(404).end();
    return;
  }
  const source = await readFile(new URL(path, root), "utf8");
  const isScript = path.endsWith(".ts");
  response.writeHead(200, {
    "content-type": `${isScript ? "text/javascript" : "text/html"}; charset=utf-8`,
  });
  response.end(isScript ? stripTypeScriptTypes(source) : source);
}).listen(port, "127.0.0.1", () => console.log(`SmartUI example: http://localhost:${port}`));
