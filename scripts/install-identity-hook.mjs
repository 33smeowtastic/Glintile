import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  lstatSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trimEnd();
const hooks = join(
  git("rev-parse", "--path-format=absolute", "--git-common-dir"),
  "hooks",
);
if (
  git("rev-parse", "--path-format=absolute", "--git-path", "hooks").replaceAll(
    "\\",
    "/",
  ) !== hooks.replaceAll("\\", "/")
)
  throw Error("Custom hooks path: integrate the check manually.");
mkdirSync(hooks, { recursive: true });
const hook = join(hooks, "pre-push");
const prefix = "#!/bin/sh\n# Glintile identity check ";
const hash = (text) => createHash("sha256").update(text).digest("hex");
const script = readFileSync(
  new URL("./check-identity.mjs", import.meta.url),
  "utf8",
);
// A snapshot keeps the hook working on branches without these scripts.
const content =
  "exec node --input-type=module -e '" +
  script.replaceAll("'", "'\\''") +
  "' -- hook --pre-push\n";
const body = prefix + hash(content) + "\n" + content;
const existing = lstatSync(hook, { throwIfNoEntry: false });
if (existing) {
  const old = existing.isFile() ? readFileSync(hook, "utf8") : "";
  const snapshot = old.slice(old.indexOf("\n", prefix.length) + 1);
  if (old !== prefix + hash(snapshot) + "\n" + snapshot)
    throw Error(
      "Existing or customized pre-push hook: integrate the check manually.",
    );
}
writeFileSync(hook, body, { flag: existing ? "w" : "wx", mode: 0o755 });
chmodSync(hook, 0o755);
console.log("Installed repository-local identity check.");
