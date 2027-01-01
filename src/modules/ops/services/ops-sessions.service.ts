export interface ParsedDeviceInfo {
  browser: string;
  os: string;
  isMobile: boolean;
}

export interface OpsSessionSignOutClient {
  signOut: (options?: {
    scope?: "global" | "local" | "others";
  }) => Promise<{ error: { message: string } | null }>;
}

export function parseUserAgent(userAgent: string): ParsedDeviceInfo {
  const ua = userAgent || "";

  let os = "Dispositivo";
  let isMobile = false;

  if (/iPhone|iPad|iPod/i.test(ua)) {
    os = /iPad/i.test(ua) ? "iPadOS" : "iOS";
    isMobile = true;
  } else if (/Android/i.test(ua)) {
    os = "Android";
    isMobile = true;
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/Windows/i.test(ua)) {
    os = "Windows";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
  }

  let browser = "Navegador";
  if (/EdgA?|EdgiOS/i.test(ua)) {
    browser = "Edge";
  } else if (/OPR|Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/Firefox|FxiOS/i.test(ua)) {
    browser = "Firefox";
  } else if (/Chrome|CriOS/i.test(ua)) {
    browser = "Chrome";
  } else if (/Safari/i.test(ua)) {
    browser = "Safari";
  }

  return { browser, os, isMobile };
}

export async function revokeOtherOpsSessions(
  auth: OpsSessionSignOutClient
): Promise<{ ok: true } | { ok: false; detail: string }> {
  const { error } = await auth.signOut({ scope: "others" });
  if (error) {
    return { ok: false, detail: error.message };
  }
  return { ok: true };
}
