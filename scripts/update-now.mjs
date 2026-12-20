// Monthly: points the "Now" line at the public repo its owner worked on most in the last 31 days.
// Same repo as before: the sentence is left exactly as it was written.
// New repo: the sentence becomes "Building <name>", with the name taken from nowNames.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const OWNER = "MozartofCode", PROFILE_REPO = "MozartOfCode", MAX_NAME = 26;
const file = new URL("../profile.json", import.meta.url);
const since = new Date(Date.now() - 31 * 864e5).toISOString();

async function github(path) {
  const all = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/${path}&per_page=100&page=${page}`, {
      headers: {
        accept: "application/vnd.github+json",
        ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
      },
    });
    if (res.status === 409) return []; // empty repository
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${path}`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

const repos = (await github(`users/${OWNER}/repos?type=owner&sort=pushed`)).filter(
  (r) => !r.fork && !r.archived && !r.private && r.pushed_at > since && r.name.toLowerCase() !== PROFILE_REPO.toLowerCase());

const activity = [];
for (const { name } of repos) {
  // author= leaves out bots and automated commits.
  const dates = (await github(`repos/${OWNER}/${name}/commits?author=${OWNER}&since=${since}`)).map((c) => c.commit.author.date);
  if (dates.length) activity.push({ name, days: new Set(dates.map((d) => d.slice(0, 10))).size, commits: dates.length });
}
activity.sort((a, b) => b.days - a.days || b.commits - a.commits || a.name.localeCompare(b.name));
console.table(activity);

let json = readFileSync(file, "utf8");
const profile = JSON.parse(json);
const set = (key, value) => {
  json = json.replace(new RegExp(`("${key}": )"(?:[^"\\\\]|\\\\.)*"`), (_, label) => label + JSON.stringify(value));
};

const top = activity[0]?.name;
let result = `Kept: "${profile.now}"`;
if (top && top !== profile.nowRepo) {
  const name = profile.nowNames[top] ?? top.replace(/[-_]+/g, " ");
  const now = `Building ${name.length > MAX_NAME ? name.slice(0, MAX_NAME - 1).trimEnd() + "…" : name}`;
  set("now", now);
  set("nowRepo", top);
  result = `Changed: "${profile.now}" to "${now}"`;
}
// Recording the month means one commit each run. GitHub switches off schedules in repos idle for 60 days.
set("nowChecked", new Date().toISOString().slice(0, 7));
writeFileSync(file, json);

console.log(result);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, result + "\n");
