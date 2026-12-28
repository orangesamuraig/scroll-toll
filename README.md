# Scroll Toll

A Firefox extension that interrupts scrolling with an LSAT-style question. Answer it to keep browsing.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/question-dark.png">
  <img src="images/question-light.png" alt="A question about red book covers over a blurred feed, under a striped toll barrier">
</picture>

It covers YouTube, Reddit and Instagram, plus any site you add in the settings. Only active scrolling counts, and a question appears at a random point between 3 and 8 minutes by default.

If you miss one, the explanation stays up for 15 seconds before you can go on.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/answer-dark.png">
  <img src="images/answer-light.png" alt="The same question after a wrong answer, with the right choice in green and an explanation below">
</picture>

The toolbar button opens the settings.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/settings-dark.png">
  <img src="images/settings-light.png" alt="Settings with switches for YouTube, Reddit and Instagram, and how often to ask" width="360">
</picture>

The feed in these screenshots is made up.

## Run it

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click "Load Temporary Add-on" and choose `src/manifest.json`.

Firefox removes temporary add-ons when it quits, along with the list of questions you've seen. Save a copy first under Backup in the settings.

## Files

- `src/engine.js` generates questions and checks by brute force that the logic, numbers and ordering-game questions have exactly one right answer.
- `src/bank.js` holds 50 hand-written questions. None come from real LSATs.
- `src/background.js` decides when to interrupt, and records each question before showing it so it never repeats.
- `src/content.js` measures scrolling and covers the page.
- `src/sites.js` decides which sites are covered.
- `src/ui/` is the question screen and the settings.

## Test it

```sh
node test/engine.test.js 3000    # no repeats, well-formed questions
node test/english.test.js        # re-solves questions from their finished text
python3 test/browser_test.py     # needs Playwright; runs a Chrome copy on mock pages
npx web-ext lint -s src
```

The browser test runs in Chrome, so check changes in Firefox by hand too.

## Package it

```sh
cd src && zip -r ../scroll-toll.zip .
```

## License

All rights reserved. The Bricolage Grotesque font in `src/ui/font/` is under the SIL Open Font License, included beside it.

Not affiliated with or endorsed by LSAC, which owns the LSAT trademark.
