export const SUCCESS_DISPLAY_MS = 30000;
export function successExpired(job, now = Date.now()) {
  return job?.state === 'done' && Number.isFinite(job.completedAt) && now >= job.completedAt + SUCCESS_DISPLAY_MS;
}
