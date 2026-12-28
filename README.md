# Scroll Toll

A Firefox extension that interrupts scrolling with an LSAT-style question. Answer it to keep browsing.

It covers YouTube, Reddit and Instagram, plus any site you add in the settings. Only active scrolling counts, and a question appears at a random point between 3 and 8 minutes by default.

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
