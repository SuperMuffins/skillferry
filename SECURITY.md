# Security and trust

Use the latest revision of the main branch. Review a skill with `show` before installing it and review future changes before giving an agent access to the project. A skill contains instructions that can influence an agent with access to files and tools.

The CLI needs no credentials. It reads local files, compares text and creates missing files in the chosen workspace. It does not invoke an agent, fetch remote skills or execute skill contents. Audit reports include folder names, which may themselves be private.

Use a trusted checkout where other processes cannot change directories during installation. The CLI rejects linked paths it detects and uses exclusive file creation. It does not isolate a project from other users or processes on the machine.

## Reporting a concern

Use the repository's Security tab to report privately when available. Otherwise open an issue requesting a private contact channel without disclosing sensitive details. Never include a live key, an unredacted environment dump or a private project in a public issue. Provide a minimal example with synthetic data, the Node.js version and the operating system.
