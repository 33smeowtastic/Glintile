import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  appendFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("Identity check blocks raw identities before publishing", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "identity-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const good = "123+example@users.noreply.github.com",
    bad = "hidden@example.invalid";
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Example",
    GIT_AUTHOR_EMAIL: good,
    GIT_COMMITTER_NAME: "Example",
    GIT_COMMITTER_EMAIL: good,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null",
  };
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_COMMON_DIR",
    "GIT_CONFIG_COUNT",
    "GIT_OBJECT_DIRECTORY",
  ])
    delete env[key];
  const git = (...args) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  const script = (name) =>
    fileURLToPath(new URL("../scripts/" + name + ".mjs", import.meta.url));
  git("init", "-q", "-b", "main");
  git("commit", "--allow-empty", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  const check = (id, pass, tag = "") => {
    const r = spawnSync(process.execPath, [script("check-identity"), "--ci"], {
      cwd,
      env: { ...env, REVIEW_SHA: id, GITHUB_REF: tag },
      encoding: "utf8",
    });
    assert.equal(r.status, pass ? 0 : 1, r.stderr);
    assert.ok(!r.stderr.includes(bad) && !r.stdout.includes(bad));
    if (!pass) assert.match(r.stderr, /Non-private/);
  };
  check(base, true);
  env.GIT_COMMITTER_EMAIL = bad;
  git("tag", "-a", "v1", "-m", "Example");
  check(base, false, "refs/tags/v1");
  git("commit", "--allow-empty", "-qm", "unsafe");
  env.GIT_COMMITTER_EMAIL = good;
  writeFileSync(
    join(cwd, ".mailmap"),
    "Example <" + good + "> <" + bad + ">\n",
  );
  git("commit", "--allow-empty", "-qm", "clean tip");
  const tip = git("rev-parse", "HEAD");
  check(tip, false);
  const tree = git("rev-parse", "HEAD^{tree}");
  const commit = (msg) => git("commit-tree", tree, "-p", base, "-m", msg);
  check(commit("Example\n\nCo-authored-by: Example <" + bad + ">"), false);
  check(
    commit("Example\n\n  Acked-by: <" + bad + ">, Example <" + good + ">"),
    false,
  );
  check(commit("Example\n\nTested-by: Example <" + good + ">"), true);
  check(commit("Message with " + bad), false);
  check(commit("Update vite@6 and playwright@1.58.2"), true);
  check(commit("Example\n\nTested-by: Example <vite@6>"), false);
  env.GIT_AUTHOR_NAME = bad;
  check(commit("name"), false);
  env.GIT_AUTHOR_NAME = "Example";
  env.GIT_AUTHOR_EMAIL = bad;
  check(commit("author"), false);
  env.GIT_AUTHOR_EMAIL = good;
  const remote = join(cwd, "remote.git");
  git("init", "--bare", "-q", remote);
  execFileSync(process.execPath, [script("install-identity-hook")], {
    cwd,
    env,
  });
  git("push", "-q", remote, base + ":refs/heads/test");
  const denied = spawnSync("git", ["push", remote, tip + ":refs/heads/test"], {
    cwd,
    env,
    encoding: "utf8",
  });
  assert.notEqual(denied.status, 0);
  assert.match(denied.stderr, /Non-private/);
  assert.ok(!denied.stderr.includes(bad));
  assert.equal(
    git("ls-remote", remote, "refs/heads/test").split("\t")[0],
    base,
  );
  const install = () =>
    spawnSync(process.execPath, [script("install-identity-hook")], {
      cwd,
      env,
    });
  assert.equal(install().status, 0);
  const hook = join(cwd, ".git", "hooks", "pre-push");
  appendFileSync(hook, "# Custom rule\n");
  const before = readFileSync(hook, "utf8");
  assert.notEqual(install().status, 0);
  assert.equal(readFileSync(hook, "utf8"), before);
});
