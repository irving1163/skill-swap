// Builds a fully static, browser-only demo into ./out (no server, no Supabase).
// Server API routes are temporarily moved aside because static export can't include them.
import { execSync } from "node:child_process";
import fs from "node:fs";
const api = "src/app/api", tmp = ".api-stash";
const moved = fs.existsSync(api);
if (moved) fs.renameSync(api, tmp);
try {
  execSync("next build", { stdio: "inherit", env: { ...process.env, STATIC_DEMO: "1", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" } });
} finally {
  if (moved) fs.renameSync(tmp, api);
}
