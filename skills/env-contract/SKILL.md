---
name: env-contract
description: Compare environment variables read by an application with its sample configuration and setup docs. Use when onboarding fails or a config change may leave deployments missing a key.
---

# Trace the configuration contract

Start at the application entry point and find the config loader. Check how it handles missing keys, empty strings, defaults and build-time substitution. Follow aliases from validation schemas to actual reads. A key referenced only by a test runner belongs in the test scope.

Build a table with key name, consumer file and line, phase (build, start, request or test), required condition and documentation status. Read tracked examples and deployment templates. Keep values out of the report and avoid opening real secret files or dumping the environment.

- A mandatory key with a nonempty example can still break onboarding when the docs omit how to obtain it. Flag that separately from a missing key.
- Distinguish an optional key with a default from a feature flag that makes another key mandatory. Give the enabling condition.
- Check external injection, computed names and framework conventions before marking a documented key unused. Label unresolved reads as uncertain.

If asked to patch, add placeholders only and keep the sample runnable where defaults allow it. Verify with a clean, synthetic configuration through the narrowest available config test. Report the first failing condition and any phases left untested.
