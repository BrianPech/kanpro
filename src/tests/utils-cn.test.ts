import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn utility (@/lib/utils)", () => {
  it("merges conflicting Tailwind classes keeping the latest value", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
    expect(cn("text-sm text-muted-foreground", "text-foreground")).toBe(
      "text-sm text-foreground"
    );
  });

  it("handles conditional objects, arrays, and falsy values", () => {
    expect(
      cn("base", false && "hidden", undefined, null, ["flex", "gap-2"], {
        "opacity-50": true,
        "pointer-events-none": false,
      })
    ).toBe("base flex gap-2 opacity-50");
  });
});
