export function assertValid<T>(
  parsed:
    | { success: true; data: T }
    | { success: false; error: { issues: Array<{ message: string }> } },
  fallbackMessage: string
): T {
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || fallbackMessage);
  }
  return parsed.data;
}
