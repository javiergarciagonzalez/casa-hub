import { describe, it, expect } from "vitest";
import { computeRemainingSeconds, formatCountdown } from "@/lib/timer-utils";

describe("Timer utilities", () => {
  it("formats countdown seconds as MM:SS or H:MM:SS", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(309)).toBe("05:09");
    expect(formatCountdown(3720)).toBe("1:02:00");
  });

  it("computes remaining seconds accurately without drift", () => {
    const now = 1_000_000;
    expect(computeRemainingSeconds(now + 10_200, now)).toBe(11);
    expect(computeRemainingSeconds(now - 500, now)).toBe(0);
    expect(computeRemainingSeconds(null, now)).toBe(0);
  });
});
