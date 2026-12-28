# The version number follows the milestones

**Status: accepted**, decided by the owner on 28 December 2026.

The version is `0.<epic>.<step>`, from the highest closed milestone named `M<epic>.<step>` (ADR 0012). It is worked out from GitHub, not chosen, so it always says how far the plant is built.

## Decisions

- **The first number stays 0 until the official release.** It becomes 1 only when the owner asks.
- **A milestone counts once it is closed.** While M2.4 is open the version is 0.2.3. A milestone without a number, such as "Faults" or "Nice to have", does not change it.
- **The commit tells builds apart.** All builds between two milestones share a version, a fix after a release included. The header shows both on every page, for example `0.2.5 (0431dfc)`; a `+` after the commit means uncommitted changes.
- **Nobody edits it by hand.** `pnpm roadmap` writes it to `package.json`, and a pull request to `main` fails when it does not match the milestones.
- **A release gets the tag `v<version>`** on its commit on `main`.

## Consequences

- The version went down once, from 0.3.0 to 0.2.3. Nothing depended on the order: the package is private and had no GitHub releases.
- The tags `v0.1` to `v0.4` are older than this scheme and stay. So is the name "version 0.3" of the build that is live today.
- After closing a milestone, the roadmap has to be regenerated on `dev` and reach `test` before the pull request to `main` passes.
