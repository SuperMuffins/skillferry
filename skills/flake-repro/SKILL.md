---
name: flake-repro
description: Isolate an intermittent test failure by comparing seeds, execution order, parallelism and shared state. Use when CI fails sporadically or a test passes alone.
---

# Isolate a flaky test

Extract the failing assertion, runner version, worker count, seed, time zone and preceding tests from the failing job when available. Start with the repository's runner and existing fixtures. Keep unrelated dependency upgrades out of the reproduction.

1. Establish a bounded run budget. Reuse an existing failure log for expensive suites and run the narrowest useful subset locally.
2. Compare the failing test alone with the smallest known failing group under the same seed. If only the group fails, bisect the preceding tests while preserving order. Confirm a suspected pair in both orders.
3. If order has no effect, compare one worker with the original worker count. Inspect shared ports, temporary paths, database namespaces and teardown hooks. For time-sensitive failures, pin the clock or time zone in the fixture before changing timeouts.
4. Keep a short record of each changed variable, attempts, failures and the first divergent observation. A clean rerun alone cannot identify the cause.

Provide a copyable reproduction command and the strongest supported hypothesis. If a fix is requested, repeat the original failure case and a control case. Report residual uncertainty when the failure cannot be reproduced.
