/** One warn line per problem: an identifier, then the error's own code or name. */
export function warn(id: string, error?: unknown): void {
  const e = error as { code?: unknown; name?: unknown; message?: unknown } | undefined;
  console.warn(`[fom] ${id} ${String(e?.code ?? e?.name ?? 'E_UNKNOWN')}: ${String(e?.message ?? error ?? '')}`);
}
