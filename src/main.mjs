import { appendFileSync } from "node:fs";
import { onlyImagesChange, pullRequest, table } from "./readme.mjs";

/** @import { Check } from "./readme.mjs" */

const BRANCH = "gitdebt/readme-images";
const USER_AGENT = "gitdebt-readme-action";

/** A failure whose message tells the user what to do. */
class ActionError extends Error {}

/** @param {string} name */
const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim();

/** @param {string} name */
function required(name) {
  const value = process.env[name];
  if (!value) throw new ActionError(`${name} is not set. Run this in GitHub Actions.`);
  return value;
}

/** @param {string} name @param {string | number} value */
const output = (name, value) => appendFileSync(required("GITHUB_OUTPUT"), `${name}=${value}\n`);

/** @param {string} text */
const summary = (text) => appendFileSync(required("GITHUB_STEP_SUMMARY"), `${text}\n`);

/**
 * @param {string} path
 * @param {string} [method]
 * @param {object} [body]
 */
async function github(path, method = "GET", body) {
  const response = await fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${input("token")}`,
      "user-agent": USER_AGENT,
      "x-github-api-version": "2022-11-28",
    },
    body: body && JSON.stringify(body),
  });
  const answer = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, body: answer };
}

/**
 * A GitHub request that must succeed.
 * @param {string} path
 * @param {string} [method]
 * @param {object} [body]
 */
async function must(path, method, body) {
  const answer = await github(path, method, body);
  if (answer.ok) return answer.body;
  const message = `GitHub refused ${method ?? "GET"} ${path}: ${answer.status} ${answer.body.message ?? ""}`;
  if (/not permitted to create|resource not accessible/i.test(answer.body.message ?? "")) {
    throw new ActionError(
      `${message}. Give the job \`contents: write\` and \`pull-requests: write\`, and allow GitHub Actions to create pull requests in Settings > Actions > General.`,
    );
  }
  throw new ActionError(message);
}

/**
 * @param {string} repository
 * @returns {Promise<Check>}
 */
async function readCheck(repository) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://api.gitdebt.com/api/readme/${repository}/check.json`, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(90_000),
    });
    if (response.ok) return response.json();
    if (response.status === 404) {
      throw new ActionError(`gitdebt cannot read the README of ${repository}. The repository must be public and have a README.`);
    }
    if (attempt === 4) throw new ActionError(`gitdebt answered ${response.status}. Run the job again later.`);
    await new Promise((resolve) => setTimeout(resolve, 5_000 * attempt));
  }
}

/**
 * Writes the fixed README to the action's own branch and opens the pull
 * request, or brings the open one up to date.
 * @param {string} repository
 * @param {Check} check
 */
async function openPullRequest(repository, check) {
  const { default_branch: base } = await must(`/repos/${repository}`);
  const file = `/repos/${repository}/contents/${check.path.split("/").map(encodeURIComponent).join("/")}`;
  const current = await must(`${file}?ref=${encodeURIComponent(base)}`);
  const text = Buffer.from(current.content, "base64").toString("utf8");
  if (!onlyImagesChange(text, check)) {
    console.log("::notice::The README changed a moment ago. The next run makes the pull request.");
    return null;
  }

  const { title, body } = pullRequest(check);
  const [owner] = repository.split("/");
  const head = encodeURIComponent(`${owner}:${BRANCH}`);
  const [last] = await must(`/repos/${repository}/pulls?state=all&sort=created&direction=desc&head=${head}`);
  // The same body means the same images: the pull request is current, or
  // somebody closed it on purpose.
  if (last && !last.merged_at && last.body?.trim() === body.trim()) return last.html_url;

  const { object: tip } = await must(`/repos/${repository}/git/ref/heads/${base}`);
  const tree = await must(`/repos/${repository}/git/trees`, "POST", {
    base_tree: tip.sha,
    tree: [{ path: check.path, mode: "100644", type: "blob", content: check.fixed }],
  });
  const commit = await must(`/repos/${repository}/git/commits`, "POST", {
    message: "docs: fix README images",
    tree: tree.sha,
    parents: [tip.sha],
  });
  const branch = await github(`/repos/${repository}/git/ref/heads/${BRANCH}`);
  if (branch.ok) {
    await must(`/repos/${repository}/git/refs/heads/${BRANCH}`, "PATCH", { sha: commit.sha, force: true });
  } else {
    await must(`/repos/${repository}/git/refs`, "POST", { ref: `refs/heads/${BRANCH}`, sha: commit.sha });
  }
  const pull =
    last?.state === "open"
      ? await must(`/repos/${repository}/pulls/${last.number}`, "PATCH", { body })
      : await must(`/repos/${repository}/pulls`, "POST", { title, body, head: BRANCH, base });
  return pull.html_url;
}

async function main() {
  const mode = input("mode") || "fix";
  if (mode !== "fix" && mode !== "check") throw new ActionError("`mode` must be `fix` or `check`.");
  const repository = required("GITHUB_REPOSITORY");
  const check = await readCheck(repository);
  output("broken", check.broken);
  if (check.broken === 0) {
    summary(`Each image in \`${check.path}\` loads.`);
    console.log("Each README image loads.");
    return;
  }
  summary(`### Images that do not load\n\n${table(check)}`);
  console.log(`${check.broken} README images do not load, and gitdebt can replace ${check.replaced}.`);
  if (mode === "check") {
    throw new ActionError(`${check.broken} images in ${check.path} do not load. The job summary lists them.`);
  }
  if (check.replaced === 0) return;
  const address = await openPullRequest(repository, check);
  if (address) {
    output("pull-request", address);
    console.log(`Pull request: ${address}`);
  }
}

await main().catch((error) => {
  const message = error instanceof ActionError ? error.message : `Unexpected error: ${error?.message ?? error}`;
  console.log(`::error::${message.replace(/%/g, "%25").replace(/\r?\n/g, "%0A")}`);
  process.exitCode = 1;
});
