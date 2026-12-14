# Checking the live site

Ava reads the live site for four things: whether a new post's address is free, which pages to
link to, whether each link works, and whether a published post is live. All of it is reading
public pages: never sign in, fill a form, click a button that changes something, or accept
anything on the user's behalf.

## 1. Which tool to use

Many sites sit behind a firewall (Cloudflare and others) that blocks command-line downloads such
as `curl` or a script's `fetch`, and answers 403 or a "verify you are human" page. A real browser
gets through. Use the first of these you have:

1. **A browser tool**: an agent browser, the app's built-in browser, Claude in Chrome, or any
   tool that opens a page in a real browser and lets you read it.
2. **A web-fetch tool** of the app.
3. **The command line** (`curl -sI`, Node's `fetch`).

A 403, a challenge page, a timeout or an empty page tells you nothing about the address. Try the
next tool. When none reaches the site, ask the user once, with the links, to open them and say
what they see. Never guess, and never call an address free, or a link working, without a check.

Never pass a firewall challenge for the user or work around it. If a browser shows one, try the
next tool. If no tool gets through, ask the user, as above.

## 2. The list of live pages

The site's sitemap lists its public pages. Look for it at the profile's `sitemap` (in `## Checks`).
If the profile has none, try `<site>/sitemap-index.xml`, then `<site>/sitemap.xml`, then the
`Sitemap:` line in `<site>/robots.txt`. A sitemap index lists other sitemaps: read each one. Keep
the list of addresses (`<loc>`) in `ava-work/sitemap.txt`, one file for the whole conversation
(beside the per-post folders). A browser may say it cannot format the file (XSLT); the addresses
are still there. In a browser tool that runs JavaScript, this lists them:
`[...document.documentElement.outerHTML.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])`.
Otherwise read the page text, or open `view-source:` of the address.

Also call `entries_list` on the collection: it has every saved entry, including ones the sitemap
leaves out (drafts, posts not yet built).

The sitemap does not list redirects or pages hidden from search (a pricing or sign-up page often
is). So an address missing from the sitemap is not proven free, and a page the profile names is
not wrong because the sitemap leaves it out. Open those too (sections 3 and 4). The sitemap's
`lastmod` dates say nothing about whether the list is complete.

## 3. Is the address free, and is it a good one?

First the search phrase: for a new post it is in the mini-brief. For a finished article, take it
from the title and headings, and name it in the suggestions so the user can change it
([review.md](review.md)).

Then look for a page on the site that already targets that phrase (the sitemap's addresses, and
the titles from `entries_list`): a service page, an older post. If one does, a free address is
still a bad choice for the same phrase: the two pages would compete in search. For a new post,
choose an angle and an address that do not overlap, and link to that page. For the user's own
article, choose an address that does not overlap, and offer the rest (a different search
phrase, a link to that page) as suggestions.

Then check the address you chose:

1. `entries_list` has no file with this name.
2. The address is not in the sitemap.
3. Open the address itself and read the result:

| You see | Meaning |
| --- | --- |
| The site's "page not found" page, status 404 | Free. |
| You end up at a different address | A redirect owns it. Choose another address. |
| A real page, status 200 | Taken. Choose another address. |
| 403, a challenge, a timeout | Unknown. Try the next tool (section 1). |

In a browser tool that runs JavaScript, this gives the status and where you ended up:
`({url: location.href, status: performance.getEntriesByType('navigation')[0].responseStatus})`.
Otherwise use the page title and heading, and the address bar.

## 4. Internal links

Find link targets in this order: the profile's `## Internal links`, then the sitemap and
`entries_list` (pages and posts on the same topic, read from their addresses and titles). Choose
two to five that help this reader. In the user's own article, a link goes on words already
there where possible. A new sentence to carry a link is a suggestion like any other: show it
word for word and add it only if they pick it. Copy each address exactly as the sitemap writes it (host,
trailing slash). Open each one, or at least each one that is not in the sitemap, and use it only
if it loads as a real page at that same address (no redirect, no 404).

## 5. After publishing

A few minutes after the save, open the post's address with the same tools and confirm that the
title is there. If the site has not rebuilt yet, say when to look, and give the link.

## 6. The preview page

`scripts/preview.mjs` downloads the profile's preview page itself. If it prints `FETCH_FAILED`
because the firewall blocks it, and you have a browser tool that runs JavaScript: open that page,
read `document.documentElement.outerHTML`, save it to `ava-work/preview-page.html`, and run the
preview again with `--page ava-work/preview-page.html`.
