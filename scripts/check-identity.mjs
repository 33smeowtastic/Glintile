// Read raw Git identities without mailmap rewriting. Never log the addresses.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function git(...args) {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trimEnd();
}

const oid = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const privateAddress =
  /^(?:[a-z0-9-]+(?:\+[a-z0-9-]+)?(?:\[bot\])?@users\.noreply\.github\.com|noreply@github\.com)$/i;
function checkIdentity(line, source, requireField = true) {
  const email = line.match(/<([^<>]+)>(?: \d+ [+-]\d{4})?\s*$/)?.[1];
  // A display name, a second trailer address or a message may also reveal an email.
  const addresses = line.match(/[^\s<>,;:()@]+@[^\s<>,;:()@]+/gu) || [];
  if (
    (requireField && !privateAddress.test(email || "")) ||
    addresses.some((value) => {
      const token = value.replace(/[.!?。]+$/u, "");
      // Allow a numeric package version in prose, never in an identity.
      if (!requireField && /^[\w./-]+@v?\d+(?:\.\d+){0,2}$/i.test(token))
        return false;
      return !privateAddress.test(token);
    })
  ) {
    throw Error(
      "Non-private or missing Git identity in " +
        source +
        ". Use a GitHub noreply address.",
    );
  }
}

const seen = new Set();
function checkObject(id, type) {
  if (seen.has(id)) return;
  const raw = git("cat-file", type, id);
  const blank = raw.indexOf("\n\n");
  const header = (blank < 0 ? raw : raw.slice(0, blank)).split("\n");
  const roles = type === "tag" ? ["tagger"] : ["author", "committer"];
  for (const role of roles) {
    const field = header.find((line) => line.startsWith(role + " "));
    checkIdentity(field || "", id.slice(0, 12) + " " + role);
  }
  for (const line of raw.slice(blank + 2).split("\n")) {
    const trailer = /^\s*[\w-]+-by\s*:/i.test(line);
    if (trailer || line.includes("@"))
      checkIdentity(
        line,
        id.slice(0, 12) + (trailer ? " trailer" : " message"),
        trailer,
      );
  }
  seen.add(id);
}

function checkRef(id) {
  if (!oid.test(id)) throw Error("Invalid revision.");
  if (git("rev-parse", "--is-shallow-repository") !== "false")
    throw Error("Fetch full history before checking identities.");
  while (git("cat-file", "-t", id) === "tag") {
    checkObject(id, "tag");
    id = git("cat-file", "tag", id).split("\n", 1)[0].slice(7);
    if (!oid.test(id)) throw Error("Invalid tag target.");
  }
  if (git("cat-file", "-t", id) !== "commit") throw Error("Expected a commit.");
  for (const commit of git("rev-list", id).split("\n"))
    checkObject(commit, "commit");
}

try {
  const mode = process.argv[2];
  if (mode === "--pre-push") {
    for (const update of readFileSync(0, "utf8")
      .split(/\r?\n/)
      .filter(Boolean)) {
      const [, id] = update.split(" ");
      if (!oid.test(id)) throw Error("Invalid pre-push revision.");
      if (!/^0+$/.test(id)) checkRef(id);
    }
  } else if (mode === "--ci") {
    const head = process.env.REVIEW_SHA || "";
    checkRef(head);
    if (process.env.GITHUB_REF?.startsWith("refs/tags/")) {
      const tag = git("show-ref", "--verify", "--hash", process.env.GITHUB_REF);
      if (tag !== head && git("rev-parse", tag + "^{}") !== head)
        throw Error("Unexpected tag target.");
      checkRef(tag);
    }
  } else if (!mode) {
    for (const name of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"])
      checkIdentity(git("var", name), name);
    checkRef(git("rev-parse", "HEAD"));
  } else throw Error("Invalid check mode.");
  console.log("Git identity check passed for %d objects.", seen.size);
} catch (error) {
  console.error(
    error.status == null
      ? error.message
      : "Could not verify Git identity. Check the repository and configuration.",
  );
  process.exitCode = 1;
}
