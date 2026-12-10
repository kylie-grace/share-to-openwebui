// Set only after the maintainer has approved and created the public repository.
// Private forge addresses must never be bundled in a portable release.
export const repositoryUrl = '';

export function projectLinks(value = repositoryUrl) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || url.port || url.search || url.hash || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)) throw new Error('Use an approved public HTTPS GitHub repository URL.');
  const repository = url.href.replace(/\/$/, '');
  return { repository, issues: repository + '/issues', releases: repository + '/releases' };
}
