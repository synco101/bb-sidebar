import { z } from "zod";

const threadId = z.string().trim().min(1);

/** Fork: Archived shelf and archive buttons. */
export const archiveRpcContract = {
  archiveThreads: {
    input: z.object({ threadIds: z.array(threadId).min(1) }).strict(),
    output: z.object({
      archived: z.number(),
      failures: z.array(z.object({ threadId: z.string(), error: z.string() })),
    }),
  },
  unarchiveThread: {
    input: z.object({ threadId }).strict(),
    output: z.object({ ok: z.boolean() }),
  },
};
