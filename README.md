# Fix broken README images

A GitHub Action that finds the images in your README that no longer load. It opens a pull request that replaces the ones [gitdebt](https://gitdebt.com) can draw: star history charts, stats cards, top languages, pinned repositories, trophies and contributor images from services that stopped.

![The pull request of the action: a table with three images that do not load, and the replacement of each one.](assets/pull-request.png)

## Use

```yaml
name: README images
on:
  schedule:
    - cron: "23 5 * * 1"
  workflow_dispatch:
permissions:
  contents: write
  pull-requests: write
jobs:
  fix:
    runs-on: ubuntu-latest
    steps:
      - uses: zhom/gitdebt-readme-action@v1
```

Allow the pull request in Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests". This also works in the repository of your profile README.

To only check, and fail the job when an image does not load:

```yaml
      - uses: zhom/gitdebt-readme-action@v1
        with:
          mode: check
```

## What it changes

- Only the address of an image that does not load. Your markup, sizes, links and order stay.
- An image that gitdebt cannot draw is in the table with the replacement "none", and stays as it is.
- The action keeps one pull request, from the branch `gitdebt/readme-images`. If you close it, the action opens no other one for the same images.

Outputs: `broken` has the number of images that do not load, and `pull-request` has the address of the pull request.

The action needs no checkout. It reads the README on the default branch of a public repository through gitdebt.com, and sends gitdebt only the name of the repository. To fix one README without a workflow, open [gitdebt.com/fix](https://gitdebt.com/fix).

## Star History

<a href="https://gitdebt.com/zhom/gitdebt-readme-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/gitdebt-readme-action/chart.svg?theme=dark&animate=1" />
    <img alt="Cumulative GitHub stars for zhom/gitdebt-readme-action over time" src="https://api.gitdebt.com/api/repos/zhom/gitdebt-readme-action/chart.svg?theme=light&animate=1" />
  </picture>
</a>

## Contributors

<a href="https://gitdebt.com/zhom/gitdebt-readme-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/gitdebt-readme-action/stats/contributors.svg?theme=dark&animate=1" />
    <img alt="Everyone who has landed commits in zhom/gitdebt-readme-action, ranked by commit count" src="https://api.gitdebt.com/api/repos/zhom/gitdebt-readme-action/stats/contributors.svg?theme=light&animate=1" />
  </picture>
</a>

## License

[MIT](LICENSE)
