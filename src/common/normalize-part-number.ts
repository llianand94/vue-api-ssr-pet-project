export function normalizeNumber (s: string) {
  return s.toUpperCase().replace(/[\s\-/.]/g, "")
}