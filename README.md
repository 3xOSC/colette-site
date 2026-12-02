# Colette — website

One-page website for **[Colette](https://apps.apple.com/app/id6763777428)**, an iPhone app for making Instagram carousel posts and stories.

**Live:** https://colette-app.com/ (mirror: https://3xosc.github.io/colette-site/)

## What's on the page

| # | Section | Anchor |
|---|---------|--------|
| — | Hero: "Carousel posts", App Store button | `#top` |
| — | Contents: (1)–(6), every row links to its section | `#contents` |
| 1 | Carousels & stories: a carousel, a story, a video slideshow (Pro) | `#formats` |
| 2 | Seamless swipe: one photo split across three slides | `#seamless` |
| 3 | Tools: background removal, eraser, doodle, handwriting, stickers, frames, fonts, lasso (Pro) | `#tools` |
| 4 | How it works: pick → drop → swipe → export | `#how` |
| 5 | Free & Pro | `#pricing` |
| 6 | Get the app | `#download` |
| — | Footer: Instagram, Carousel splitter, Support, Privacy, Terms, App Store | — |

### `/split` — Instagram carousel splitter (`split.html`, `split.css`, `split.js`)

A free tool page for search traffic ("instagram carousel splitter", "split photo for instagram"). Cuts one photo into 2–9 slides, 4:5 / 3:4 / 1:1 / 1.91:1, 1080 px wide, entirely in the browser: nothing is uploaded. Starts with the Seamless photo as an example; drag to move, a zoom slider, slides one by one, a stored (uncompressed) zip without a library, and "Save to Photos" through the share sheet on touch devices. Below: how-to, sizes, questions, and the app (App Store campaign `split-cta`). Served at `/split` by Workers static assets (`split.html` → `/split`); paths are relative so the GitHub Pages mirror works too. Canvas export is blocked on `file://` — test over HTTP. `split.css` / `split.js` are linked with `?v=N`: bump N whenever either changes, or browsers mix new markup with a cached old stylesheet (happened 02.12).

All links go to a real destination: the App Store listing, [@colette.pages](https://www.instagram.com/colette.pages/) on Instagram, `support@colette-app.com`, the [Privacy Policy](https://colette-app.com/privacy) and [Terms](https://colette-app.com/terms), or an anchor on the page.

## Stack

Plain HTML, CSS and a little vanilla JavaScript. No framework, no build step, no dependencies.

- Fonts: Inter Tight, Bodoni Moda and Allura from Google Fonts.
- Responsive from 320 px up to 2560 px, with its own layout for phones, tablets and desktops. Tested in Chrome and Safari (WebKit).
- The mobile menu is a modal dialog: the page behind it is `inert`, focus stays inside, and Esc closes it. Without JavaScript the menu button is replaced by a link to the contents.
- Respects `prefers-reduced-motion`.
- Includes Open Graph and Twitter card tags and the Safari Smart App Banner (`apple-itunes-app`).
- Every App Store link carries an App Analytics campaign (`pt=128536756&ct=site-…`), so installs from the site show up in App Store Connect → App Analytics → Sources → Campaigns. New link → new `ct`.
- Analytics: Cloudflare Web Analytics, injected by the zone (automatic setup, "excluding EU visitors"). Do not add the JS snippet by hand: the zone's token is refused for manual sends (404, CORS error in the console).

```
index.html        page markup (+ JSON-LD: Organization, WebSite, MobileApplication)
style.css         styles
script.js         menu, headline fitting, small interactions
split.html/.css/.js  the carousel splitter at /split
robots.txt        allows everything, points to the sitemap
sitemap.xml       every public URL on colette-app.com, including the colette-legal pages
favicon.ico       48 px, from the app icon (Google wants a multiple of 48)
assets/
  app/            app icon, App Store screenshots, seamless-carousel slides
  feed/ photos/   example carousels and photos made with Colette templates
  covers/         carousel covers made in Colette (the closing section)
  img/            stickers, cover crop, social preview image (og.jpg)
  texture-fawn.jpg  first-screen texture (fawn fur from the app)
```

## Run locally

Open `index.html` in a browser. To serve it over HTTP instead:

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

## Deploy

**colette-app.com** is the `colette-site` Cloudflare Worker (`wrangler.jsonc`): this folder as static assets, minus `.assetsignore`. Paths the site doesn't have — `/privacy`, `/terms`, `/press…`, `/support` — go to the `colette-legal` Worker through a service binding (`worker.js`); `/support` is its root page. Publish with `npx wrangler deploy` from this folder.

GitHub Pages also serves the `main` branch, root folder (`.nojekyll` turns Jekyll off), as a mirror; `canonical` points to colette-app.com.

## Credits

Images are Colette's own: photos, stickers and textures from the app's templates, plus the App Store screenshots.

© 2026 Colette. All rights reserved.
