# 2027 Bingo

**Play: https://dbolser.github.io/2027-bingo/**

An AI bingo card for 2027.

- The card is shuffled once per browser session: a reload keeps your layout, a new tab deals a new one.
- Tap a square to see matching headlines, then press "It happened" to stamp it. Stamps are kept in your browser.
- Headlines come from the [Hacker News search API](https://hn.algolia.com/api). A GitHub Action refreshes `news.json` every six hours.

It is a static page with no build step. Squares and their news searches are in `squares.js`.

```sh
python3 -m http.server   # run it locally
node --test              # test it
node build-news.mjs      # refresh the headlines
```

Fonts: Kreon and Varela Round, both under the SIL Open Font License.
