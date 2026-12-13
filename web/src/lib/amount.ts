/**
 * GEN typed by a person, as wei; "" when it is not an amount. A comma is read as a decimal point
 * only before one or two digits ("2,5"): "1,000" is ambiguous and stays refused.
 */
export function toWei(text: string): string {
  const typed = text.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
  const m = /^(\d+)(?:\.(\d{1,18}))?$/.exec(typed);
  if (!m) return "";
  const one = BigInt(10) ** BigInt(18);
  return (BigInt(m[1]) * one + BigInt((m[2] || "").padEnd(18, "0") || "0")).toString();
}
