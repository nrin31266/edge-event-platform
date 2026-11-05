import assert from "node:assert/strict";
import { mkdtemp, mkdir, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { resetLocalD1State } from "./reset-local-d1.mjs";

test("resetLocalD1State removes only the local D1 state directory", async () => {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "edge-event-platform-"));
  const stateFile = join(
    workspaceRoot,
    ".wrangler",
    "state",
    "v3",
    "d1",
    "state.sqlite",
  );
  const sentinelFile = join(workspaceRoot, "keep.txt");

  await mkdir(join(workspaceRoot, ".wrangler", "state", "v3", "d1"), {
    recursive: true,
  });
  await writeFile(stateFile, "local d1 state");
  await writeFile(sentinelFile, "keep");

  await resetLocalD1State(workspaceRoot);

  await assert.rejects(stat(stateFile));
  await assert.doesNotReject(stat(sentinelFile));
});
