/** Tunables for the memory pass (spec 14). Architecture section 11 numbers are the starting point. */
export const MEMORY_TRIGGER = 10
export const MEMORY_BACKOFF = 4
/** A pass holds `chats.memoryLockUntil` this many minutes so two devices cannot double-extract. */
export const MEMORY_LOCK_MINUTES = 3
/** Extraction reads at most this many newest unprocessed messages. */
export const MEMORY_CHUNK_MAX = 40
