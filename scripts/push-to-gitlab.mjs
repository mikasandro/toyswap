#!/usr/bin/env node

const GITLAB_HOST = process.env.GITLAB_HOST ?? "gitlab.com";
const GITLAB_TOKEN = process.env.GITLAB_TOKEN;
const PROJECT_PATH = process.env.GITLAB_PROJECT_PATH ?? "mikasandro/givloop";
const BRANCH = process.env.GITLAB_BRANCH ?? "main";
const IMPORT_URL =
  process.env.GITLAB_IMPORT_URL ?? "https://github.com/mikasandro/toyswap.git";

if (!GITLAB_TOKEN) {
  console.error("Missing GITLAB_TOKEN. Create one at https://gitlab.com/-/user_settings/personal_access_tokens");
  console.error("Scopes required: api, write_repository");
  process.exit(1);
}

const apiBase = `https://${GITLAB_HOST}/api/v4`;
const encodedPath = encodeURIComponent(PROJECT_PATH);

async function gitlab(path, { method = "GET", body } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      "PRIVATE-TOKEN": GITLAB_TOKEN,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const detail =
      typeof payload === "object" && payload?.message
        ? JSON.stringify(payload.message)
        : text || response.statusText;
    throw new Error(`GitLab API ${method} ${path} failed (${response.status}): ${detail}`);
  }

  return payload;
}

async function ensureProject() {
  try {
    return await gitlab(`/projects/${encodedPath}`);
  } catch (error) {
    if (!String(error.message).includes("(404)")) {
      throw error;
    }
  }

  const name = PROJECT_PATH.split("/").pop();
  console.log(`Creating GitLab project ${PROJECT_PATH} from ${IMPORT_URL}...`);
  return gitlab("/projects", {
    method: "POST",
    body: {
      name,
      path: name,
      visibility: "private",
      import_url: IMPORT_URL,
    },
  });
}

async function pushCurrentBranch() {
  const { execSync } = await import("node:child_process");
  const run = (command) => execSync(command, { stdio: "inherit" });
  const remoteUrl = `https://oauth2:${GITLAB_TOKEN}@${GITLAB_HOST}/${PROJECT_PATH}.git`;

  run("git remote remove gitlab 2>/dev/null || true");
  run(`git remote add gitlab "${remoteUrl}"`);
  run(`git push gitlab ${BRANCH} --force`);
}

async function main() {
  const existing = await gitlab(`/projects/${encodedPath}`).catch(() => null);
  const project = existing ?? (await ensureProject());

  console.log(`GitLab project ready: ${project.web_url}`);

  if (!existing) {
    console.log("Import started from GitHub. GitLab may take a few minutes to finish.");
  } else {
    await pushCurrentBranch();
    console.log(`Pushed ${BRANCH} to ${project.web_url}`);
  }

  console.log("Next: Cursor dashboard → Integrations → GitLab → Manage → Sync Repos");
  console.log(`Then in Slack: @Cursor repo=${PROJECT_PATH} dis bonjour`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
