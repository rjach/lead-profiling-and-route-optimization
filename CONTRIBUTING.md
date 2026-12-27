# Contributing

Bug reports, ideas and pull requests are welcome. By taking part you agree to
the [code of conduct](CODE_OF_CONDUCT.md).

## Before you start

For anything larger than a small fix, open an issue first so we can agree on the
approach. Report security problems [privately](SECURITY.md).

## Setup

Follow the [README](README.md#run-it-locally). Use your own database and Google
key. The planner tests need neither.

## Making a change

1. Branch from `main`, or from your fork: `feat/...`, `fix/...`, `docs/...` or `chore/...`.
2. Follow the conventions in [AGENTS.md](AGENTS.md). They apply to people too.
3. Add or update tests for planning, scoring and validation changes.
4. Run the same checks as CI:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

5. Open a pull request and fill in the template.

Never commit `.env`, API keys, or business data collected from Google.

## How changes get merged

- `main` only changes through pull requests. The `checks` job must pass and every
  review conversation must be resolved.
- Pull requests are squash-merged. The title becomes the commit message, so write
  it as a [conventional commit](https://www.conventionalcommits.org), such as
  `fix: keep visited stops when re-planning`.
- [@rjach](https://github.com/rjach) maintains the project and has the final say
  when people disagree.

## License

Your contributions are licensed under the [MIT License](LICENSE).
