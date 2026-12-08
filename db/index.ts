import { drizzle } from "drizzle-orm/netlify-db";
import * as schema from "./schema";

const createDb = () => drizzle({ schema });

let instance: ReturnType<typeof createDb> | undefined;

/**
 * Returns the Netlify Database client. The connection is created lazily on
 * first use so that importing this module during `next build` (when no
 * database connection is available) never fails.
 */
export function getDb() {
  instance ??= createDb();
  return instance;
}
