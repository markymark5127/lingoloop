import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "./database.types";

export type { Database, Json } from "./database.types";

/** A Supabase client typed against the schema in supabase/migrations (regenerate: `npm run db:types`). */
export type Db = SupabaseClient<Database>;

type PublicTables = Database["public"]["Tables"];
/** A table's row type, e.g. `Row<"vocabulary_items">`. */
export type Row<T extends keyof PublicTables> = PublicTables[T]["Row"];

/** A JSON object, for NOT NULL jsonb columns such as `learning_events.meta`. */
export type JsonObject = { [key: string]: Json | undefined };
