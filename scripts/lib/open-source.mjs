/**
 * The recap printed under the hand-picked open-source highlights, on the home page and in
 * the GitHub profile README. Both print `summary` as it is, so its wording lives here only.
 *
 * @param {{ repo: string, merged: string }[]} pulls  merged pull requests: `owner/name`, ISO merge time
 * @param {string} list  where every one of them is listed
 */
export function recap(pulls, list) {
  if (pulls.length === 0) {
    throw new Error('no merged pull requests found: refusing to publish an empty recap');
  }
  const perProject = new Map();
  for (const { repo } of pulls) {
    const project = repo.split('/')[1];
    perProject.set(project, (perProject.get(project) ?? 0) + 1);
  }
  // Most contributed-to first, then by name, so the order is stable between runs.
  const projects = [...perProject]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .map(([project]) => project);
  const count = pulls.length;
  const names = projects.length === 1 ? projects[0] : `${projects.slice(0, -1).join(', ')} and ${projects.at(-1)}`;
  return {
    mergedPullRequests: count,
    projects,
    since: Math.min(...pulls.map(({ merged }) => Number(merged.slice(0, 4)))),
    summary: `${count} merged pull request${count === 1 ? '' : 's'} in ${names}.`,
    list,
  };
}
