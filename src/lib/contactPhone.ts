export function normalizeContactPhone(phone: string): string | null {
  const value = phone.trim();
  if (!/^\+?[\d ().-]+$/.test(value)) return null;
  const compact = value.replace(/[ ().-]/g, "");
  const number = /^0[1-9]\d{8,9}$/.test(compact)
    ? "92" + compact.slice(1)
    : compact.replace(/^(?:\+|00)/, "");
  return /^[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function formatContactPhone(number: string, original: string): string {
  const mobile = /^92(3\d{2})(\d{3})(\d{4})$/.exec(number);
  if (mobile) return `+92 ${mobile[1]} ${mobile[2]} ${mobile[3]}`;
  return original.trim();
}
