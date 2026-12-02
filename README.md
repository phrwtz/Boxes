# Boxes

An interactive introduction to conditional probability. The activity compares two family questions with experiments involving covered boxes, aces, and twos.

## View the activity

GitHub Pages: https://phrwtz.github.io/Boxes/

You can also open `docs/index.html` directly in a browser. No installation, server, account, or build step is required.

## Source files

- `docs/index.html`: the opening questions, portraits, and final explanation.
- `docs/app.js`: activity steps, animations, browser history, answer feedback, and sound effects.
- `docs/style.css`: responsive layout and presentation.
- `docs/*.png`: local image assets.
- `image-prompts/`: prompts used to generate the box images.

Edit the files in `docs/` to update the published activity. All asset paths are relative, so it works under the repository's `/Boxes/` URL as well as from a local file.

## GitHub Pages settings

In **Settings → Pages**, choose **Deploy from a branch**, then select **main** and **/docs** and click **Save**. GitHub publishes the contents of `docs/`; `.nojekyll` keeps the site as plain static files. Subsequent pushes to `main` update the site automatically.

For local changes, run `node --check docs/app.js` to check JavaScript syntax, then open `docs/index.html` to review the activity. Run `node tests/answer-locking.test.cjs` to verify that submitted answers stay locked.

The activity uses an idealized model in which the two colors and the two child genders are equally likely and independent. It is intended to demonstrate conditional probability.
