# Standup team randomizer

A static, backend-free standup order tool with a GitHub Primer-inspired UI.
The complete team configuration lives in the URL, so a copied link recreates
the same members, attendance, and speaking order in any browser.

## Features

- Add, edit, and remove members in the UI, with undo for removals.
- Store a display name and optional GitHub username for each member.
- Show GitHub avatars when available, with initials as the fallback.
- Mark absent members without deleting them from the shared team.
- Generate and copy a Fisher-Yates randomized speaking order.
- Keep that order when someone leaves, and add latecomers at the end.
- Link each speaker to their open assigned repository issues or GitHub Project items.
- Share the selected GitHub repository or project with the team configuration.
- Update the shareable URL after every member, attendance, or order change.
- Follow the system light or dark theme, with explicit overrides.

## Development

Requirements:

- Node.js 24 or newer
- npm 10 or newer

```shell
npm install
npm run dev
```

The preview server prints the first available URL starting at
`http://127.0.0.1:4173`.

Run the executable checks and production build with:

```shell
npm run typecheck
npm test
npm run build
```

The project has no runtime dependencies; TypeScript is installed only for type
checking. The build uses Node's built-in type stripping and writes browser-ready
ES modules to `dist/`.

## URL state

The state lives in the URL fragment, so browsers never send it to the web host.
The compact schema uses one JSON tuple per repeated `m` parameter:

```text
#m=["Ada Lovelace","octocat"]&m=["Grace Hopper","",0]
```

Each tuple stores the display name and optional GitHub username. The presence
flag is omitted when the member is present and stored as `0` when absent. The
app uses `history.replaceState`, so edits immediately update both the address
bar and the read-only copy field without reloading the page. Team data is not
stored on a server or in local storage; only the theme preference is local.

An optional `gh` parameter stores the path of a GitHub repository or Project,
without the `https://github.com/` origin. In the speaking order, repository
links show open issues assigned to that member. Project links show open issues
and pull requests assigned to that member.

After a shuffle, `o` lists member positions in speaking order and `d` is the day
of the shuffle, for example `o=2.0.1&d=2026-12-29`. Everyone who opens the link
sees that order until someone shares a new one.

Links created before the state moved to the fragment (`?m=...&gh=...`) still
work and are rewritten on load. Older long-form parameters are not supported.

## Deployment

The [GitHub Pages workflow](.github/workflows/deploy-pages.yml) tests the app,
builds it, and publishes `dist/` whenever `main` changes. In the repository's
**Settings > Pages** screen, set **Build and deployment > Source** to
**GitHub Actions** once, then push to `main` or run the workflow manually.

For other static file hosts, publish the contents of `dist/`. All asset
references are relative, so the artifact works at a domain root or a
repository subpath without additional configuration.
