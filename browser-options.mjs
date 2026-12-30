import {existsSync} from "node:fs";

// Prefer an explicitly selected browser, then an installed system Chromium on Linux.
export function browserOptions() {
  const path = process.env.CHROME || (process.platform === "linux" && existsSync("/usr/bin/chromium") && !existsSync("/opt/google/chrome/chrome") ? "/usr/bin/chromium" : null);
  return path ? { executablePath: path } : { channel: "chrome" };
}
