import type { ServerContext, ServerHandlers } from "./server-context";
import { runThreadTasks } from "./thread-tasks";

/** Fork: archive and restore from the sidebar's own shelves. */
export function createServerArchive(ctx: ServerContext) {
  const handlers = {
    async archiveThreads({ threadIds }) {
      // The sidebar shows its own confirmation, so bb's per-thread dialog is
      // skipped. Archive takes children with it but leaves an idle agent
      // session loaded, hence the stop; a failed stop only misses a reclaim.
      const result = await runThreadTasks(threadIds, async (threadId) => {
        await ctx.bb.sdk.threads.archive({ threadId });
        await ctx.bb.sdk.threads.stop({ threadId }).catch(() => undefined);
      });
      return { archived: result.succeededThreadIds.length, failures: result.failures };
    },
    async unarchiveThread({ threadId }) {
      await ctx.bb.sdk.threads.unarchive({ threadId });
      return { ok: true };
    },
  } satisfies Pick<ServerHandlers, "archiveThreads" | "unarchiveThread">;
  return { handlers };
}
