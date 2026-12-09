# kkweon-review-changes

An agent skill that turns a code change into an abstract diagram, so you can see what a change does to the system before you read the lines.

- Works on uncommitted work, a commit or range, a PR/CL, or a pasted diff.
- Works in any repository and any version control system. Nothing to set up, nothing indexed, nothing stored.
- The agent picks one to three lenses the change actually moves: structure, behavior flow, state machine, data model, API surface.
- Output is one self-contained HTML file (inline SVG, no libraries, no network) with a text table under every diagram.
- It marks where a human should look. It is not a line-by-line bug hunt.

Inspired by [githubnext/projections](https://github.com/githubnext/projections), without the extractors, CLI or per-repo setup.

## Install

```sh
npx skills add kkweon/kkweon-review-changes
```

## Use

Ask your agent, in a repository with a change:

- `/kkweon-review-changes`
- "Show me what this branch changes as a diagram."
- "Review PR 482 as a diagram."

The agent writes `change-review-<timestamp>.html` to your temp folder and opens it.

## Examples

Real output, produced by an agent following this skill on public commits. Download and open in a browser.

| Change | Page |
| --- | --- |
| expressjs/express `723b545`, "Throw on invalid status codes" | [examples/express-723b545.html](examples/express-723b545.html) |
| encode/httpx `f8981f3`, "Add the 'proxy' parameter and deprecate 'proxies'" | [examples/httpx-f8981f3.html](examples/httpx-f8981f3.html) |

## What is in the repo

| Path | What it is |
| --- | --- |
| `skills/kkweon-review-changes/SKILL.md` | The instructions the agent follows. |
| `skills/kkweon-review-changes/assets/template.html` | The page that draws the diagrams. The agent fills in one JSON block. |
| `skills/kkweon-review-changes/scripts/build.mjs` | Optional helper: checks the JSON and fills the template. Needs only Node, no packages. Without Node the agent does the same steps by hand. |
| `examples/` | Sample pages. |

## Reading the page

| Mark | Meaning |
| --- | --- |
| Green, `+` | Added |
| Amber, `~` | Modified |
| Red, dashed, `−` | Removed |
| Gray | Unchanged context |
| Dotted outline | Not confirmed by reading the code |
| Purple number | A place the agent suggests you read |

## License

MIT
