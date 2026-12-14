# Changelog

What changed for people who use the Well Actually plugin, newest first.
The version is the one of the npm package `wellactually`, which every agent installs.

## 0.15.1 (2026-12-14)

- **Fix** Reviewers see the format of every finding field, so findings with fixes are no longer rejected and lost [#67](https://github.com/passsy/wellactually/pull/67)
- **Fix** A rejected finding names the field and value that is wrong, and the review warns when a reviewer finished without saving it [#67](https://github.com/passsy/wellactually/pull/67)
- **Fix** Reviewers are told when a file goes on after the lines they read [#67](https://github.com/passsy/wellactually/pull/67)

[diff v0.15.0...v0.15.1](https://github.com/passsy/wellactually/compare/v0.15.0...v0.15.1)

## 0.15.0 (2026-12-10)

- **New** Each finding can carry several ways to fix it, and you accept one in the review card or the inbox, or add your own with **+ Add a fix** [#56](https://github.com/passsy/wellactually/pull/56)
- **New** Each finding says when to address it: before this change in its own pull request, in this change, in a follow-up pull request, or as an issue, which may live upstream [#56](https://github.com/passsy/wellactually/pull/56), [#58](https://github.com/passsy/wellactually/pull/58)
- Applying review fixes never touches the reviewed pull request: no draft state, base, rebase, labels or reviewers [#65](https://github.com/passsy/wellactually/pull/65)
- OpenCode and pi install only from npm; installs from a clone of this repository are gone [#62](https://github.com/passsy/wellactually/pull/62)
- **Fix** The plugin knows its own version again, so the update notice stops offering the version you already run [#57](https://github.com/passsy/wellactually/pull/57)

[diff v0.14.0...v0.15.0](https://github.com/passsy/wellactually/compare/v0.14.0...v0.15.0)

## 0.14.0 (2026-12-02)

- **New** `npx wellactually@latest install` installs or updates the plugin in Claude Code, Codex, OpenCode and pi and signs you in [#51](https://github.com/passsy/wellactually/pull/51)
- **New** `npx wellactually uninstall` takes the Codex hooks out of `~/.codex/hooks.json` again [#52](https://github.com/passsy/wellactually/pull/52)
- **Fix** Codex keeps the hooks trusted across plugin updates: they live in `~/.codex/hooks.json` and run `~/.wellactually/codex-hook.mjs` [#52](https://github.com/passsy/wellactually/pull/52)
  Coming from an earlier version, Codex asks you to trust them in `/hooks` one last time, possibly in a new session.
- **New** A principle adds itself to an issue another principle already filed with `attach_finding`, instead of filing it twice [#46](https://github.com/passsy/wellactually/pull/46), [#48](https://github.com/passsy/wellactually/pull/48)
- Reviews check principles in an order seeded by the review, so no principle always goes first [#45](https://github.com/passsy/wellactually/pull/45)
- The holistic review runs in a worker of its own [#47](https://github.com/passsy/wellactually/pull/47)

[diff v0.13.2...v0.14.0](https://github.com/passsy/wellactually/compare/v0.13.2...v0.14.0)

## 0.13.2 (2026-11-26)

- Detector workers stay warm between hooks, so advice arrives faster [#43](https://github.com/passsy/wellactually/pull/43)
- A detector reads each file once instead of four times [#42](https://github.com/passsy/wellactually/pull/42)
- Reviews upload their suggestions in the background
- **Fix** A review registered outside its review checkout is refused [#40](https://github.com/passsy/wellactually/pull/40)
- **Fix** Verification removes its proof worktrees when it is done [#41](https://github.com/passsy/wellactually/pull/41)

[diff v0.13.1...v0.13.2](https://github.com/passsy/wellactually/compare/v0.13.1...v0.13.2)

## 0.13.1 (2026-11-23)

- **New** Codex tells you when the Well Actually hooks wait for your review in `/hooks` [#34](https://github.com/passsy/wellactually/pull/34)
- **Fix** Reviews work without `rg` installed and keep more of the advisory board [#38](https://github.com/passsy/wellactually/pull/38)

[diff v0.13.0...v0.13.1](https://github.com/passsy/wellactually/compare/v0.13.0...v0.13.1)

## 0.13.0 (2026-11-23)

- **New** Detectors react to the MCP tools an agent is about to call, with `onTool`
- **New** The review card shows a minimap of the findings beside the finding's text
- **New** The review card sends a finding's note to the agent
- Review findings read like news stories and go to a PR word for word, with your note worked in
- The first advice of a session says how to change a rating
- The review skill applies fixes and posts findings itself, without separate skills

[diff v0.12.0...v0.13.0](https://github.com/passsy/wellactually/compare/v0.12.0...v0.13.0)

## 0.12.0 (2026-11-17)

- **New** Agents rate advice as relevant or not relevant, with what it did: adjust, keep, noted, unclear or wrong [#31](https://github.com/passsy/wellactually/pull/31)
- **New** Whole-project reviews split into change sets [#19](https://github.com/passsy/wellactually/pull/19)
- Repeated advice shows only its summary and asks for a rating again [#20](https://github.com/passsy/wellactually/pull/20)
- Reviews report the findings you rejected [#32](https://github.com/passsy/wellactually/pull/32)
- Review timing reports are opt-in [#15](https://github.com/passsy/wellactually/pull/15)
- Claude Code shows findings in the browser inbox instead of inline cards [#16](https://github.com/passsy/wellactually/pull/16)

Older releases are in the [git history](https://github.com/passsy/wellactually/commits/main).
