# Contributing to SkillFerry

Start with a workflow or compatibility problem you have experienced. Describe the smallest example that shows the problem, your operating system, and the relevant client and Node.js versions. Redact private paths, tokens and customer data.

## Add a workflow

1. Create `skills/<name>/SKILL.md` using a short lowercase name with hyphens. The portable catalog currently accepts a single Markdown file per skill.
2. Follow the frontmatter in [cli-compat](skills/cli-compat/SKILL.md). Put `name` first and a plain, single-line `description` second. Keep the name identical to its folder. Explain when the agent should use the workflow.
3. Include a decision that benefits from domain experience, a concrete verification step and the expected output. Keep external actions under the user's control.
4. Add an example prompt to the README. In the PR, include a small synthetic example, what you observed and one case where the skill should stay inactive.
5. Run `node --test`. The catalog test compares each preview with files installed in a temporary project. Describe any manual client testing separately.

## Portable catalog headers

Use lowercase letters, digits and single hyphens. Windows reserves the exact
names `con`, `prn`, `aux`, `nul`, `com1`–`com9` and `lpt1`–`lpt9` even for folders.
Choose a descriptive name such as `con-guide` instead.

Use a plain, unquoted sentence for the description. Avoid leading YAML indicators,
surrounding whitespace, tabs, comments (` #`), a trailing colon and colon-space.
Collections, tags, anchors, aliases and block scalars are outside this subset.
Spell out the task instead of using a standalone number, date, boolean or null
value. For example, use `Check release dates` instead of `2026-10-01`.
URLs and words such as `C#` are fine. This check is deliberately conservative
and does not implement a general YAML parser.

## Improve the CLI

Add a failing example to `test/cli.test.js`, then run `node --test` on Node.js 22 or later. Use temporary folders. Preserve existing files and keep commands offline. Each PR should solve one independently useful problem.

## Open tasks

| Task | How to demonstrate the improvement |
| --- | --- |
| Case differences between platforms | Create `Example` in one agent root and `example` in another. Detect this portability issue consistently on Linux and Windows without renaming either directory. |
| Find the first differing line | Report the first changed line for divergent copies without printing their contents. Cover CRLF and a file ending early. |
| [Check required skills in CI](https://github.com/SuperMuffins/skillferry/issues/5) | Use the JSON report to check two required locations. Include missing, matching and conflicting fixtures. |
| [Choose either demo copy](https://github.com/SuperMuffins/skillferry/issues/6) | Support both copy directions with a keyboard and verify reset on mobile. |
| Client discovery checks | Record a reproducible installation and discovery test with the client version, OS, paths, and an observed limitation or fix. Use a disposable project. |

Check existing issues and pull requests before starting overlapping work. A reproducible bug report is welcome even when you do not have a fix.
