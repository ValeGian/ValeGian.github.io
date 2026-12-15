/**
 * Writes src/data/open-source.json: the pull requests I authored that were merged into
 * public projects neither mine nor Translated's. Pull requests merged into someone's fork
 * are left out, because they have not reached the project.
 *
 * Run weekly by .github/workflows/open-source.yml. GH_TOKEN, when set, only raises the
 * search API's rate limit: everything read here is public.
 *
 *   node scripts/open-source-stats.mjs
 */
import { writeFile } from 'node:fs/promises';
import { recap } from './lib/open-source.mjs';

const QUERY = 'author:ValeGian is:pr is:merged is:public -user:ValeGian -org:translated';
const OUT = 'src/data/open-source.json';
const API = 'https://api.github.com';
const headers = {
  accept: 'application/vnd.github+json',
  ...(process.env.GH_TOKEN && { authorization: `Bearer ${process.env.GH_TOKEN}` }),
};

async function get(path) {
  const response = await fetch(`${API}${path}`, { headers });
  if (!response.ok) throw new Error(`GET ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function mergedPulls() {
  const pulls = [];
  for (let page = 1; ; page++) {
    const { items, total_count: total } = await get(
      `/search/issues?q=${encodeURIComponent(QUERY)}&per_page=100&page=${page}`,
    );
    pulls.push(...items.map((item) => ({
      repo: item.repository_url.split('/repos/')[1],
      merged: item.pull_request.merged_at,
    })));
    if (pulls.length >= total || items.length === 0) return pulls;
  }
}

const pulls = await mergedPulls();
const forks = [];
for (const repo of new Set(pulls.map((pull) => pull.repo))) {
  if ((await get(`/repos/${repo}`)).fork) forks.push(repo);
}
// The linked list leaves the forks out too, so it shows exactly what is counted.
const query = [QUERY, ...forks.map((repo) => `-repo:${repo}`)].join(' ');
const result = recap(
  pulls.filter((pull) => !forks.includes(pull.repo)),
  `https://github.com/search?q=${encodeURIComponent(query)}&type=pullrequests`,
);
await writeFile(OUT, `${JSON.stringify(result, null, 2)}\n`);
console.log(result.summary);
