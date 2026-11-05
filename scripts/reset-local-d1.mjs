import { rm } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function isWithin(parentPath, targetPath) {
  const relativePath = relative(parentPath, targetPath);
  return (
    relativePath !== "" &&
    !relativePath.startsWith(
      `..${process.platform === "win32" ? "\\" : "/"}`,
    ) &&
    relativePath !== ".." &&
    !isAbsolute(relativePath)
  );
}

export async function resetLocalD1State(workspaceRoot) {
  const resolvedWorkspaceRoot = resolve(workspaceRoot);
  const stateRoot = resolve(
    resolvedWorkspaceRoot,
    ".wrangler",
    "state",
    "v3",
    "d1",
  );

  if (!isWithin(resolvedWorkspaceRoot, stateRoot)) {
    throw new Error("Refusing to reset D1 state outside the repository.");
  }

  await rm(stateRoot, { recursive: true, force: true });
  return stateRoot;
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  const workspaceRoot = resolve(dirname(scriptPath), "..");
  const stateRoot = await resetLocalD1State(workspaceRoot);
  console.log(`Reset local D1 state: ${stateRoot}`);
}
