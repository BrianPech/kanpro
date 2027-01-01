import { describe, expect, it, vi } from "vitest";
import {
  parseUserAgent,
  revokeOtherOpsSessions,
  type OpsSessionSignOutClient,
} from "./ops-sessions.service";

describe("ops-sessions.service", () => {
  it("parses mobile and desktop user agents cleanly", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
      )
    ).toEqual({ browser: "Safari", os: "iOS", isMobile: true });

    expect(
      parseUserAgent(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
      )
    ).toEqual({ browser: "Chrome", os: "Android", isMobile: true });

    expect(
      parseUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      )
    ).toEqual({ browser: "Chrome", os: "macOS", isMobile: false });
  });

  it("revokes other sessions using scope others", async () => {
    const auth: OpsSessionSignOutClient = {
      signOut: vi.fn().mockResolvedValue({ error: null }),
    };

    expect(await revokeOtherOpsSessions(auth)).toEqual({ ok: true });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });
});
