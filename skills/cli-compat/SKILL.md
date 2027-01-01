---
name: cli-compat
description: Review a command-line change for breakage in scripts and CI. Use when changing flags, defaults, output formats, prompts or exit codes.
---

# Review a CLI as a caller would

Choose the comparison baseline from the requested revision or the last documented interface. Trace invocations in CI, package scripts and examples to the parser and output handlers. Record the baseline source if an old executable is unavailable.

For each changed behavior, identify a concrete invocation that distinguishes the two versions. Use disposable fixtures for writes. Capture stdout, stderr and the process exit status independently. A passing shell pipeline can hide an earlier failing command.

Check the relevant boundaries:

- Omitted option versus an explicit empty value, repeated flags, positional values after `--` and paths with spaces.
- Redirected output versus a terminal. Check that progress, prompts and color sequences stay out of machine-readable output.
- Empty input, no matches and malformed input. Identify callers that branch on those statuses or parse specific fields.

Return the smallest failing invocation, the observed or inferred difference and the affected caller. Separate executed results from source-level predictions. If asked to fix a regression, add a subprocess test covering all three output channels before changing the implementation.
