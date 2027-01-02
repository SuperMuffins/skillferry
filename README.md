# SkillFerry

Find out when two coding agents are following different versions of the same project skill. SkillFerry compares local `SKILL.md` files, previews bundled workflows and installs missing copies without overwriting edits.

Node.js 22+ · No runtime dependencies · Runs offline · [v0.2.0 release](https://github.com/SuperMuffins/skillferry/releases/tag/v0.2.0)

[Try the interactive demo](https://supermuffins.github.io/skillferry/#demo) to compare two migration instructions in your browser. You can edit the samples without installing the CLI or uploading project files.

For example, Codex and Antigravity can use one copy of a skill while Claude Code uses another. After someone edits just one copy, `audit` identifies the folders to compare.

```text
different cli-compat .agents/skills/cli-compat, .claude/skills/cli-compat
```

## Check a project in one command

From a trusted project root, run this in PowerShell or Bash with Node.js 22+ and npm.

```sh
npm exec --yes --ignore-scripts --package=https://github.com/SuperMuffins/skillferry/archive/0d519f89315a9fdf88b4389f183428b2513cdad1.tar.gz -- skillferry audit
```

The URL pins the source to the commit behind v0.2.0. npm downloads it into its cache and may check GitHub again on later runs. The audit leaves your project files and global packages untouched. Use the checkout below to work fully offline after cloning.

If you see `No project skills found.`, try the demo below. If you see `different`, compare the reported folders before deciding which changes to keep.

## Try it in a checkout

Clone the repository and run the demo. It creates a temporary project, changes one copy and removes the temporary project when finished.

```sh
git clone https://github.com/SuperMuffins/skillferry.git
cd skillferry
npm run demo
```

Run these commands from the SkillFerry folder. The preview leaves the project unchanged.

```sh
node bin/skillferry.js list
node bin/skillferry.js show cli-compat
node bin/skillferry.js install cli-compat --target antigravity --dry-run
```

```text
would-create .agents/skills/cli-compat/SKILL.md
```

## Use it in your project

From the root of your own project, pass the path to the checkout. Replace the example path with your local path. Review the skill with `show` before installing it.

```sh
node /path/to/skillferry/bin/skillferry.js audit
node /path/to/skillferry/bin/skillferry.js install cli-compat --target all
node /path/to/skillferry/bin/skillferry.js check cli-compat --target all
```

| Target | Project destination |
| --- | --- |
| [antigravity](https://antigravity.google/docs/skills/), [codex](https://developers.openai.com/codex/skills/) or [cursor](https://cursor.com/docs/context/skills) | `.agents/skills/<name>/SKILL.md` |
| [claude](https://code.claude.com/docs/en/skills) | `.claude/skills/<name>/SKILL.md` |
| all | Both locations, once each |

- **audit** groups local skills by folder name across the two destinations and `.cursor/skills`. It includes custom skills. A single copy is fine. If two copies disagree, compare the reported paths and choose the intended edits manually.
- **check** compares every requested copy against the bundled version. Two identical local edits can pass `audit` and fail `check`.
- **install** checks every destination first. A differing file blocks the whole plan. Unexpected I/O errors during creation can still leave a partial install. Rerun after correcting the error. To undo, remove only the files reported as `created` after checking for local edits.

## Antigravity CLI

Install a project skill from your workspace root. In a new Antigravity session, invoke it by name with a slash. If a Codex or Cursor installation already matches, the command reports `current` and leaves the shared file alone.

```sh
node /path/to/skillferry/bin/skillferry.js install cli-compat --target antigravity
node /path/to/skillferry/bin/skillferry.js check cli-compat --target antigravity
agy --mode plan -p "/cli-compat Review the CLI changes in this workspace for CI regressions."
```

Only the separate `agy` command sends a task to Antigravity and uses your account quota. SkillFerry itself stays offline.

## Check for drift in CI

Run `node /path/to/skillferry/bin/skillferry.js audit --json` in the project being checked. For example, an edited Claude copy produces exit code 1 and this report on stdout.

```json
{
  "schemaVersion": 1,
  "skills": [
    {
      "name": "cli-compat",
      "status": "different",
      "folders": [".agents/skills/cli-compat", ".claude/skills/cli-compat"]
    }
  ]
}
```

The report contains folder names and comparison results only. An empty project returns an empty `skills` array. Use the exit code to distinguish a conflict from a failed scan.

### Print counts without logging project paths

Use this GitHub Actions step after setting up Node.js 22+ and making a trusted copy of SkillFerry available. Run it at the root of the project you want to check. Change the CLI path if your checkout is elsewhere.

```yaml
- name: Audit agent skills
  shell: bash
  run: |
    code=0
    report=$(node ./tools/skillferry/bin/skillferry.js audit --json 2>/dev/null) || code=$?
    if [ "$code" -le 1 ]; then
      node -e '
        try {
          const input = require("node:fs").readFileSync(0, "utf8");
          const { schemaVersion, skills } = JSON.parse(input);
          if (schemaVersion !== 1 || !Array.isArray(skills)) throw new Error();
          const counts = { single: 0, identical: 0, different: 0 };
          for (const { status } of skills) {
            if (!Object.hasOwn(counts, status)) throw new Error();
            counts[status]++;
          }
          console.log(`single=${counts.single} identical=${counts.identical} different=${counts.different}`);
        } catch {
          process.exitCode = 2;
        }
      ' <<<"$report" || code=2
    else
      code=2
    fi
    if [ "$code" -eq 2 ]; then echo "SkillFerry audit failed." >&2; fi
    exit "$code"
```

The `|| code=$?` clause lets Bash finish the report even with `set -e`. For one conflicting pair the log shows `single=0 identical=0 different=1` and the step exits with 1. On a scan or parsing error the step emits a generic message and exits with 2. Run the CLI locally to see the paths and error details.

Exit codes are `0` for success, `1` for a difference or missing required copy, and `2` for usage or filesystem errors. Comparisons normalize CRLF line endings. Only the entry file is compared. Linked skill paths are rejected. Use a trusted project directory.

## Bundled workflows

| Skill | Try asking your coding agent |
| --- | --- |
| [cli-compat](skills/cli-compat/SKILL.md) | Will the new exit codes break scripts calling this CLI? |
| [env-contract](skills/env-contract/SKILL.md) | Which keys are missing from the example environment for a clean install? |
| [flake-repro](skills/flake-repro/SKILL.md) | This test fails only after the billing suite. How can we reproduce it? |

The CLI installs instructions. Your agent runs the workflow when invoked. Discovery depends on the client version and settings.

## Contribute

Want to try a small change? Start with [reporting the first differing line](https://github.com/SuperMuffins/skillferry/issues/1). To reproduce the problem, run `npm run demo` and look at the second audit. It tells you which files disagree, but leaves you to find the changed line.

Other tasks include [case differences across operating systems](https://github.com/SuperMuffins/skillferry/issues/2), [checking required skills in CI](https://github.com/SuperMuffins/skillferry/issues/5) and [making both demo editors usable as a source](https://github.com/SuperMuffins/skillferry/issues/6). See [open issues](https://github.com/SuperMuffins/skillferry/issues) for the latest status.

Run `node --test` from the checkout. See the [contribution guide](CONTRIBUTING.md) for starter tasks and the [Turkish roadmap](ROADMAP.tr.md) for the release plan.

[Security and trust](SECURITY.md) · [MIT license](LICENSE)
