# Desktop app for Windows and Mac

Desk research and plan for a proof of concept (PoC), 28 December 2026. The question of the owner: how much work does an executable add to a release on itch.io? **The PoC has not been run**; its results go in section 7.

Statements with a source are marked [n]. "Expected" marks a judgement that the PoC has to confirm.

## Verdict

- **Feasible, with Electron.** The app is static, stores nothing and calls no server. The wrapper opens the existing build; `src/` should not have to change (expected).
- **The wrapper is the small part.** The work that returns is testing two systems per release and keeping Electron up to date (expected).
- **Signing is the real decision**, and it differs per system:
  - **Mac:** $99 a year removes the block.
  - **Windows:** no certificate removes the warning at once. Start unsigned.
- **The HTML release does not depend on any of this.**

## 1. Electron or Tauri

| | Electron | Tauri |
|---|---|---|
| Web engine | its own Chromium, the same on both systems | WebView2 (Chromium) on Windows, WebKit on Mac [1] |
| Layout checks | one engine | two engines |
| Extra tools | none, only Node | Rust, plus the C++ build tools on Windows [2] |
| Windows build from a Mac | expected to work for a zip; see section 5 | possible, "should only be used as a last resort" [3] |
| Download | large: carries Chromium | small: uses the system's web engine |
| Engine updates | ours, by releasing a new version | the system's |

**Proposed: Electron.** The board is laid out closely, so one engine is worth more than a small download.

## 2. What the wrapper needs

- **Its own folder**, `desktop/`, with its own `package.json`, so the web app's dependencies stay as they are.
- **The build with relative paths**, as `pnpm build:itch` makes it. The normal build expects `/pwr-simulator/`.
- **A custom protocol** (`app://`) instead of `file://`. Electron advises it, because a page on `file://` can reach every file on the machine [4]. It has to be registered as a standard scheme for relative paths to work [5].
- **The safe defaults left on**: context isolation, sandbox, no Node in the page [4]. The app needs nothing from the system, so no preload script either.

### Time in a hidden window

Plant time stands still while the browser tab is hidden (ADR 0008; `src/useSimulation.ts` checks `document.hidden`). Electron's `backgroundThrottling` is on by default and also affects page visibility [6]. Left on, a minimised window should pause the plant as a hidden tab does (expected). Turned off, the plant might run on while minimised, against the ADR. **Leave it on.**

## 3. Signing on Mac

- **Without notarization** macOS blocks the app. The player has to go to System Settings, Privacy & Security, "Open Anyway" [7].
- **"Damaged and can't be opened"** can also appear for players who download with a browser. itch.io says players who use the itch app do not have this [8].
- **To remove it:** the Apple Developer Program, $99 a year, which gives the Developer ID certificate and notarization [9]. Signing has to be done on a Mac [10].

## 4. Signing on Windows

An unsigned download gives "Windows protected your PC". The player chooses "Run anyway"; a company policy can forbid that [11].

**Signing does not remove this warning at once.** It shows the publisher's name, and the warning goes when enough people have installed the app: "several weeks and hundreds of clean installs" [11]. An unsigned app starts again with every version; a signed one can carry its reputation over [11].

| Option | Price | Usable here? |
|---|---|---|
| Unsigned | free | Yes. The warning returns with each version |
| Azure Artifact Signing | about $9.99 a month [12] | Individuals only in the US and Canada. Organizations also in the EU, UK and some other countries [13] |
| OV certificate | $150 to 300 a year [12] | Yes. The key must be on a hardware token or module [12], which complicates signing in GitHub Actions |
| EV certificate | $400 or more a year [12] | No reason to: it no longer skips SmartScreen [11] |
| SignPath Foundation | free | Not now. Needs an OSI-approved licence and an app already released in the form to be signed [14]. This repo has no licence |
| Microsoft Store (MSIX) | signing is free [12] | Yes, no warning at all [11], but a second shop beside itch.io |

**The sources disagree.** Electron's page says that Windows needs an EV certificate and that Artifact Signing "gets rid of SmartScreen warnings" [15]. Microsoft says that EV gives no advantage any more and that reputation still has to build [11][12]. Microsoft is followed here: it is their warning.

**Proposed: unsigned**, with a line on the itch page about "Run anyway". A small simulator may never reach hundreds of installs per version, so paying could change little. Look again if players complain.

## 5. Building and uploading

- **PoC:** both zips on the owner's Mac. Electron Packager lists Mac as a host and Windows as a target [10]. Its page says nothing about needing Wine, so the PoC has to show it.
- **Later:** GitHub Actions, one Mac and one Windows runner. Standard runners are free for public repositories [16].
- **Mac processors:** `macos-latest` is Apple Silicon [16]. Intel Macs need their own build or a universal one, which is larger.
- **Upload:** `butler push <folder> <user>/<game>:<channel>`. A channel with `win` or `mac` in its name gets that system's tag [17]. Push the whole `.app`; butler repairs file permissions, which a plain zip can lose [8].

## 6. The PoC

**Starts from** `origin/test`, on the local branch `poc/electron`. It is thrown away afterwards; only this document goes to `dev`.

1. Write the main process and package two unsigned zips: Mac (Apple Silicon) and Windows (x64).
2. Mac: check the board at 1280 and 1920 px, the horn, and that plant time follows the clock.
3. Minimise and cover the window, and see whether plant time stands still.
4. Mark the Mac zip as downloaded and note the exact warning.
5. **Owner:** start the Windows zip on a real Windows machine, and note the warning and the same checks.

**Left out:** signing, installers, automatic updates, CI, a real icon, uploading.

## 7. Results

Not run yet.

| Measure | Mac | Windows |
|---|---|---|
| Files and lines added | | |
| Changes needed in `src/` | | |
| Zip size (the web zip is 0.1 MB) | | |
| Packaging time | | |
| Warning at first start | | |
| Board at 1280 and 1920 px | | |
| Plant time when minimised or covered | | |
| Faults found | | |

## 8. Work it would add

| Once | With every release |
|---|---|
| Wrapper and packaging | Test on a Mac and on Windows |
| Icon in both formats | Update Electron |
| Workflow for both builds, and `butler` with its key as a secret | Upload two more channels |
| Text on the itch page about the warnings | Mac: notarize, if signed |
| Mac: account, certificate and secrets, if signed | |

**Electron ages quickly:** a new major version every 8 weeks, and only the latest three are supported [18]. On 28 December 2026 those are 43, 44 and 45; the PoC takes 45 (45.8.2, Chromium 156) [19]. The risk of an old version is limited, as the app loads nothing from the internet.

## Open questions for the owner

1. Is the block on a Mac acceptable, or is $99 a year worth it? Decide after step 4 of the PoC.
2. Are Intel Macs needed?
3. Does the repo get a licence? That matters beyond signing: without one, others may not reuse the code.
4. If it goes ahead: a new ADR beside ADR 0001 ("browser only"), saying that the browser stays the main target and the desktop app only wraps the same build.

## Sources

Read on 28 December 2026.

1. [Tauri: webview versions](https://v2.tauri.app/reference/webview-versions/)
2. [Tauri: prerequisites](https://v2.tauri.app/start/prerequisites/)
3. [Tauri: Windows installer](https://v2.tauri.app/distribute/windows-installer/)
4. [Electron: security](https://www.electronjs.org/docs/latest/tutorial/security)
5. [Electron: protocol](https://www.electronjs.org/docs/latest/api/protocol)
6. [Electron: web preferences](https://www.electronjs.org/docs/latest/api/structures/web-preferences)
7. [Apple: open apps safely](https://support.apple.com/en-us/102445)
8. [itch.io: macOS builds](https://itch.io/docs/itch/integrating/platforms/macos.html)
9. [Apple Developer Program](https://developer.apple.com/programs/)
10. [Electron Packager](https://github.com/electron/packager)
11. [Microsoft: SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
12. [Microsoft: code signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)
13. [Microsoft: Artifact Signing quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)
14. [SignPath Foundation: terms](https://signpath.org/terms.html)
15. [Electron: code signing](https://www.electronjs.org/docs/latest/tutorial/code-signing)
16. [GitHub: hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
17. [itch.io: butler push](https://itch.io/docs/butler/pushing.html)
18. [Electron: release timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
19. [Electron: release list](https://releases.electronjs.org/releases.json)
