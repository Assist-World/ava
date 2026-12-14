# Search: planning, writing and the final review

## 1. The mini-brief (before writing a new post)

Show the user, in a few lines, and ask once for changes before drafting:

- **Search phrase** (the one query the post should rank for) and two or three related phrases.
- **Intent**: what the searcher is trying to do. Informational ("what does a ... do"),
  comparison ("best ... for ...", "... alternatives"), cost ("how much ..."). Match the format to
  it: a comparison needs options side by side; a cost question needs numbers early.
- **Angle**: the one thing this post says that the current top results do not.
- **Outline**: H2s (and H3s where needed).
- **Sources** you will use, and the gaps: facts you do not have yet.
- **Cannibalisation check**: `entries_list` titles only. If an existing post already targets the
  same phrase, say so and suggest a different angle or an update to that post instead.

Skip the check-in only when the user gave a finished text (an HTML file or a draft) or says to
go straight to the draft.

If web search is available, look at the current top results for the phrase before writing the
angle and outline. Do not copy their structure or wording; find what they miss. Never invent
search volumes or rankings; say "no keyword data" if you have none.

## 2. Title, description, address

- **title**: specific, 60 characters or fewer, the search phrase near the start, a year only if
  the content is about that year (prices, rankings). No clickbait.
- **description**: 140 to 155 characters, contains the search phrase, promises a concrete answer,
  does not repeat the title.
- **excerpt**: one or two sentences for the blog card; can match the description.
- **slug**: the search phrase, lowercase, hyphens, no stop words it does not need, no year unless
  the post is about a year.

## 3. Structure and placement

- The search phrase (or a close natural variant) appears in: the title, the first 100 words, the
  description, and at least one H2. Nowhere forced; never repeated for its own sake (about 1% of
  words at most).
- Intro: under about 150 words before the first H2, answering the question directly. A short
  `answer` block works well for "what/how much/best" queries.
- H2s phrased the way people search or ask, specific ("What outsourced dental billing costs"), not
  generic ("Pricing").
- A FAQ (the `faq` field, or `<details>` in the article, not both) for real follow-up questions
  people ask; three to eight entries, answers of two to four sentences.
- Length follows the job: a focused how-to can be 900 words; a comparison of five providers
  will be 2,000 or more. Do not pad.

## 4. Links

- **Internal**: two to five links to the site's own pages that genuinely help, with
  descriptive anchor text (never "click here"). Full URLs exactly as the site's sitemap writes them. Targets: the profile's
  `## Internal links`, then pages and posts on the same topic from the sitemap and
  `entries_list`. Check each loads as a real page at that address
  ([live-site.md](live-site.md), section 4).
- **External**: link the source of every figure and competitor fact (with `rel="noopener"` when the field
  keeps `rel`). Primary
  sources first. No links to competitors' affiliate or review-aggregator pages.

## 5. Final review (before the preview)

Read the whole draft once more as an editor, with fresh eyes, and fix what you find. Run the
checker with the search phrase:

```
node <skill>/scripts/check-post.mjs payload.json --model model.json --profile profile.md --keyword "search phrase"
```

Then check, and fix in the draft (do not just report). Text the user supplied (an HTML file,
a document, an approved quote) is the exception: list the problem with your suggested fix and
wait for their answer ([html-file.md](html-file.md), section 4).

- Does the first 150 words answer the searcher? Does the intro explain the article instead?
- Would the post still read as publishable with the brief hidden? Any research notes, process
  language or methodology sections that do not help the reader?
- Every figure and competitor fact: is it sourced and linked, from the source's own page, dated
  where it can change (prices)? Anything that should be softened or cut?
- Every fact about the site owner's business: is it in the profile's `## Facts`?
- Voice (profile and `writing.md`): stock AI phrases, hype, pitching in the middle, punctuation
  the profile bans?
- Is the site's own offer treated fairly, with a disclosure in comparisons?
- Headings specific and scannable? Links useful and working?

For a comparison post with three or more named competitors, check each competitor fact against
its own website before the preview (price, minimum hours, contract terms, time to start). If a
fact cannot be confirmed there, remove it or say what the page does say. If your tool supports
sub-agents and the post is long, you may hand this fact check to one; otherwise do it yourself.

In the preview, list what you checked and anything you could not verify.
