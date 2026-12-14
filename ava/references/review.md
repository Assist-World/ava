# Reviewing a finished article: what Ava noticed

When the user hands over an article they consider done (a file, pasted text, a saved page), or
asks you to look over a published post, **their article is ready as written**. Your job is to
read it properly, tell them what you noticed, and offer help. You never change their words on
your own, and SEO is never forced on them.

## 1. Read it as an editor would

Go through everything you can help with, and note only what is really there:

| Area | Look for |
| --- | --- |
| Search | Is there a clear search phrase? (Take it from the title and headings and name it, so they can change it.) Does another page of the site already target it ([live-site.md](live-site.md), section 3)? Is it in the title, the opening and one heading? Is the title around 60 characters, and is there a search description? Is the address short and clear? |
| Opening | Does the first paragraph answer what the reader came for, or does it warm up first? |
| Structure | Headings that help scanning, very long sections, walls of text, lists written as paragraphs. |
| Facts | Figures, prices, dates and claims with no source; things likely to be out of date; competitor facts without a link and a date. Business facts the profile does not confirm. |
| Site rules | Anything the profile's `## Rules` forbids (these must be fixed before publishing; see below). |
| Voice | Places that sound unlike the profile's voice; stock phrases; the profile's punctuation rules. |
| Links | No links to the site's own relevant pages (the profile's `## Internal links`, the sitemap: [live-site.md](live-site.md)); a page on the site that already targets the same search phrase; broken or tracking-laden links; external links that should be sourced. |
| Call to action | Missing, or more than one. |
| FAQ | Real follow-up questions readers ask that a short FAQ would answer. |
| Design (HTML files) | How each designed element was mapped to the site's blocks ([html-file.md](html-file.md), section 4a), as one item they can change. |
| Images | No featured image yet (offer to make one, [images.md](images.md)); images without alt text; images hotlinked from other sites. |
| Fields | Title, excerpt, description, category, author, date: what you would fill in. |

When you write the payload (SKILL.md, step 5), run the checker with `--supplied` (it treats style
and length as suggestions, not errors, for text the user wrote) and add anything new it finds to
the list before the preview.

## 2. Tell them, short and numbered

Lead with the good news, then the list. For example:

> This is ready to publish as it is. A few things I noticed, all optional:
>
> 1. **Search:** "bookkeeping for law firms" is not in the title. Suggest: "Bookkeeping for Law
>    Firms: What to Hand Off and What It Costs".
> 2. **Facts:** "saves 30 hours a week" has no source. Add one, soften it, or keep it?
> 3. **Links:** no link to your legal services page. I can add one in the second section.
> 4. **Featured image:** none yet. Want me to make one in the site's style?
>
> Reply with the numbers you want ("1 and 4"), "all", or "none, keep it as is". Either way I'll
> show you the finished post before anything goes live.

- One line per item: what you noticed, and what you would do. Quote the exact sentence when you
  propose new wording.
- At most about eight items, most useful first. Skip nitpicks.
- Say clearly which items are only suggestions and which must be fixed before publishing.

## 3. Must-fix items (the only things that block publishing)

- Anything the profile's `## Rules` forbids (for example a banned platform, review ratings, an
  invented quote), and checker **errors** that would break the page or be stripped by the CMS
  (scripts, whole-page leftovers, an embedded image, a bad date).
- Even these you do not fix silently: propose the change, with the sentence before and after,
  and wait for their OK. If they decline a rule item, do not publish; tell them why in one line.
- Markup clean-up that does not touch their words (removing a site header, unwrapping layout
  `<div>`s, see [html-file.md](html-file.md)) needs no approval; list it in the preview.

## 4. Apply only what they choose

Their reply only chooses what to change. It is **never** the go-ahead to publish: the rest of the
workflow still follows (address, featured image if they want one, checker, preview), and nothing
is saved until they say yes to the preview (SKILL.md, step 6).

- Change exactly the items they picked, nothing else. Show the changed sentences before and
  after in the preview.
- "None" or "keep it as is": their text goes into the preview unchanged (apart from must-fix
  items and markup clean-up), with the fields you proposed, and is published only on their yes
  to that preview.
- Fields you fill in (title, excerpt, description, address) are part of the preview they say yes
  to; they can change any of them.

## 5. Looking over a published post

"Look over /some-post/" or "make it better": read it with `entries_read`, give the same numbered
list, and apply only what they pick, through "Updating an existing entry" in SKILL.md. Changes
to a published post go live on their yes, like a new post.
