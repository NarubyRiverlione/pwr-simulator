# The version number follows the milestones

**Status: accepted**, decided by the owner on 28 December 2026.

The version is `0.<epic>.<step>`, from the highest closed milestone named `M<epic>.<step>` (ADR 0012). It is worked out from GitHub, not chosen, so it always says how far the plant is built.

## Decisions

- **The first number stays 0 until the official release.** It becomes 1 only when the owner asks. The official release is 1.0.0, when M4.4 is closed (owner, 1 January 2027).
- **A milestone counts once it is closed.** While M2.5 is open the version is 0.2.4. A milestone without a number, such as "Faults" or "Nice to have", does not change it before the release.
- **After 1.0.0 each closed milestone raises the second number**, so Faults gives 1.1.0 (owner, 1 January 2027). "Nice to have" never closes and does not count.
- **The commit tells builds apart.** All builds between two milestones share a version, a fix after a release included. The header shows both on every page, for example `0.2.5 (0431dfc)`; a `+` after the commit means uncommitted changes.
- **Nobody edits it by hand.** `pnpm roadmap` writes it to `package.json`, and a pull request to `main` fails when it does not match the milestones.
- **A release gets the tag `v<version>`** on its commit on `main`.

## Consequences

- The version went down once, from 0.3.0 to 0.2.3. Nothing depended on the order: the package is private and had no GitHub releases.
- The tags `v0.1` to `v0.4` are older than this scheme and stay.
- After closing a milestone, the roadmap has to be regenerated on `dev` and reach `test` before the pull request to `main` passes.
- `scripts/roadmap.ts` and `scripts/check-version.ts` only know `0.<epic>.<step>`. They have to learn 1.0.0 and what follows before M4.4 is closed.
