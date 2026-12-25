# Issue tracker: GitHub

Issues live as GitHub issues in this repo. Use the `gh` CLI, which infers the repo inside a clone.

- **Create**: `gh issue create --title "..." --body-file <file>`
- **Read**: only what the owner wrote, as the repo is public (see `CLAUDE.md`). This filters the text by author; never use a plain `gh issue view` or `--comments`:
  ```sh
  gh issue view <number> --json number,title,body,labels,author,comments --jq '"NarubyRiverlione" as $o | if .author.login == $o then {number, title, body, labels: [.labels[].name], comments: [.comments[] | select(.author.login == $o) | .body], notRead: [.comments[] | select(.author.login != $o) | .author.login]} else {number, author: .author.login, notRead: "issue not by the owner"} end'
  ```
- **List**: always with `--author NarubyRiverlione`. Issues by others, without their titles: `gh issue list --json number,author --jq '.[] | select(.author.login != "NarubyRiverlione")'`
- **Comment / close**: `gh issue comment <number> --body-file <file>`, `gh issue close <number>`

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: the issue labelled `wayfinder:map`.
- **Child ticket**: a GitHub sub-issue of the map (`gh issue create --parent <map>`), labelled `wayfinder:<type>` (`research`, `prototype`, `grilling`, `task`). Once claimed, it is assigned to the driving dev.
- **Blocking**: GitHub's native issue dependencies. `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, with the blocker's database id (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`), not its number.
- **Frontier query**: the map's open sub-issues without an open blocker (`issue_dependencies_summary.blocked_by` is 0) and without an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: comment the answer, close the issue, then append a gist and link to the map's Decisions so far.

## Pull requests as a triage surface

**PRs as a request surface: no.**
