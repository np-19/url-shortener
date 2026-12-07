import { waitUntil } from '@vercel/functions';

/**
 * Executes a post-response async task safely without blocking the HTTP response.
 * On Vercel Serverless, registers the promise with `waitUntil` so the Lambda
 * runtime does not freeze before Redis Stream / cache operations complete.
 */
export const runInBackground = (task: () => Promise<unknown>, label = 'background-task'): void => {
  const promise = Promise.resolve()
    .then(task)
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[${label}] failed:`, message);
    });

  if (process.env.VERCEL === '1') {
    try {
      waitUntil(promise);
    } catch {
      // Safe fallback outside Vercel request context
    }
  }
};
