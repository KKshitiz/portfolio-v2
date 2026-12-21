/**
 * Refresh the long-lived Meta tokens before they expire, so they never need
 * regenerating by hand. Run weekly by .github/workflows/refresh-meta-tokens.yml.
 *
 *   pnpm refresh-tokens   (locally; updates .env.local in place)
 *
 * - THREADS_TOKEN: long-lived Threads tokens last 60 days. Refreshing one
 *   that is at least 24 hours old returns a token valid for another 60 days.
 * - INSTAGRAM_TOKEN: Instagram Login tokens ("IGAA…") work the same way.
 *   Unified-login system-user tokens ("EAA…") don't expire, so they're only
 *   checked, not refreshed.
 *
 * Where the new tokens go:
 * - TOKEN_OUT_DIR set (CI): one file per token, named after the variable,
 *   for the workflow to save as repo secrets. Nothing is printed.
 * - Otherwise: the matching lines in .env.local are replaced.
 *
 * Tokens are never printed. Exits non-zero if a token is invalid, so the
 * workflow run fails and GitHub emails you.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ENV_FILE = new URL("../.env.local", import.meta.url);

type Refreshed = { access_token: string; expires_in: number };

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  const body = (await res.json()) as { error?: { message: string } };
  if (!res.ok) {
    throw new Error(body.error?.message ?? `${res.status} ${res.statusText}`);
  }
  return body;
}

async function refresh(host: string, grantType: string, token: string): Promise<Refreshed> {
  const url = new URL(`${host}/refresh_access_token`);
  url.searchParams.set("grant_type", grantType);
  url.searchParams.set("access_token", token);
  return (await getJson(url.toString())) as Refreshed;
}

const updates: Record<string, string> = {};
let failed = false;

async function step(name: string, run: () => Promise<string | undefined>) {
  try {
    const token = await run();
    if (token) updates[name] = token;
  } catch (error) {
    failed = true;
    console.error(`✗ ${name}: ${(error as Error).message}`);
  }
}

const threadsToken = process.env.THREADS_TOKEN;
const instagramToken = process.env.INSTAGRAM_TOKEN;

await step("THREADS_TOKEN", async () => {
  if (!threadsToken) {
    console.log("- THREADS_TOKEN: not set, skipped");
    return undefined;
  }
  const result = await refresh("https://graph.threads.net", "th_refresh_token", threadsToken);
  console.log(`✓ THREADS_TOKEN: refreshed, valid for ${Math.round(result.expires_in / 86400)} days`);
  return result.access_token;
});

await step("INSTAGRAM_TOKEN", async () => {
  if (!instagramToken) {
    console.log("- INSTAGRAM_TOKEN: not set, skipped");
    return undefined;
  }
  if (instagramToken.startsWith("EAA")) {
    // System-user token: nothing to refresh, but fail loudly if it stopped working.
    await getJson(
      `https://graph.facebook.com/v21.0/me?fields=id&access_token=${encodeURIComponent(instagramToken)}`
    );
    console.log("✓ INSTAGRAM_TOKEN: system-user token, doesn't expire; still valid");
    return undefined;
  }
  const result = await refresh("https://graph.instagram.com", "ig_refresh_token", instagramToken);
  console.log(`✓ INSTAGRAM_TOKEN: refreshed, valid for ${Math.round(result.expires_in / 86400)} days`);
  return result.access_token;
});

const outDir = process.env.TOKEN_OUT_DIR;
if (outDir) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, token] of Object.entries(updates)) {
    writeFileSync(join(outDir, name), token, { mode: 0o600 });
  }
} else if (Object.keys(updates).length > 0) {
  if (!existsSync(ENV_FILE)) {
    console.error("No .env.local to update.");
    process.exit(1);
  }
  let env = readFileSync(ENV_FILE, "utf8");
  for (const [name, token] of Object.entries(updates)) {
    const line = new RegExp(`^${name}=.*$`, "m");
    env = line.test(env) ? env.replace(line, `${name}="${token}"`) : `${env}\n${name}="${token}"\n`;
  }
  writeFileSync(ENV_FILE, env);
  console.log(`Updated ${Object.keys(updates).join(", ")} in .env.local`);
}

if (failed) process.exit(1);
