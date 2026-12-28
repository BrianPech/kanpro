import type { LeaveApprovalMode } from "../strategies/leave-approval.strategy";

export function getInitials(name: string, fallback = "KP"): string {
  const trimmed = name.trim();
  if (!trimmed) return fallback;
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function parseStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed: unknown = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [val];
    } catch {
      return val
        .split(".")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

export function resolveApprovalMode(config: unknown): LeaveApprovalMode {
  return config &&
    typeof config === "object" &&
    (config as { approvalMode?: string }).approvalMode === "two_step"
    ? "two_step"
    : "single_step";
}
