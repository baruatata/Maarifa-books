export function normalizeTanzanianPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s().-]/g, "");
  const digits = compact.startsWith("+") ? compact.slice(1) : compact;
  if (/^0[67][0-9]{8}$/.test(digits)) return `255${digits.slice(1)}`;
  if (/^255[67][0-9]{8}$/.test(digits)) return digits;
  return null;
}
