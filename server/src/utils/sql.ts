export function toLikePattern(value: string): string {
  const escaped = value.replace(/[\\%_[]/g, '\\$&');
  return `%${escaped}%`;
}
