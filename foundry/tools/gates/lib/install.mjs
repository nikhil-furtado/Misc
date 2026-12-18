// Is a dependency directory of a module an install (`foundry pins install <id>` puts pinned test packages in
// modules/<id>/node_modules) rather than part of the module? C13 asks this of every node_modules it is shown, and the
// verify key records the same answer, so `--changed` re-runs when the answer changes (a `git add -f`, an edited
// .gitignore). Read-only git; any doubt is "no", which keeps the finding.
import { run as runProgram } from "../../cli/src/index.mjs";

/**
 * Is rel (a directory of dir) a git-ignored node_modules with no tracked file? rel is handed to git as a path, never
 * as a pathspec: it goes in as `./<rel>` (pathspec magic such as `:(top)` is only read at the very start), a rel that
 * itself starts with ':' is refused, and ls-files runs with --literal-pathspecs so glob characters match themselves.
 * check-ignore does not take --literal-pathspecs (git refuses it), and it treats its arguments as paths.
 */
export function ignoredInstall(dir, rel) {
  if (typeof rel !== "string" || rel.split("/").pop() !== "node_modules") return false;
  const [path, literal] = rel.startsWith(":") ? [null, []] : [`./${rel}`, ["--literal-pathspecs"]];
  if (path === null) return false;
  const git = (args, flags = []) => runProgram("git", ["--no-optional-locks", ...flags, "-C", dir, ...args], { timeout: 20000 });
  if (git(["check-ignore", "-q", "--", path]).status !== 0) return false;
  const tracked = git(["ls-files", "--", path], literal);
  return tracked.status === 0 && tracked.stdout.trim() === "";
}
