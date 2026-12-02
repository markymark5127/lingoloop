/** The message of a caught value. `catch` gives `unknown`, and not everything thrown is an Error. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
