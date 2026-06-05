export function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get("Authorization");
  return authHeader === `Bearer ${cronSecret}`;
}
