/**
 * Shared helpers for admin modules.
 */

/** Escape HTML attribute values. */
export function escapeAttr(s: string | null | undefined): string {
  return (s ?? '')
    .toString()
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/** Round to 2 decimal places safely. */
export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}