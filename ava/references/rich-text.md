# Rich-text (HTML) fields

Pages CMS stores a `rich-text` field with `options.format: html` as HTML. Write HTML, not
Markdown: Markdown in an HTML field prints as literal `##` and `**`. (A rich-text field with
Markdown format stores Markdown; check the field's `options.format` in the model.)

The site's layout prints the page title as the `<h1>`, and usually the author, date and
contents list. Do not repeat them in the article. The profile's `## Blocks` lists the HTML
blocks the site styles.

## Structure

- Open with one to three paragraphs that answer the question. No heading first.
- Sections are `<h2>`, sub-sections `<h3>`. Never `<h1>`, never skip a level.
- Lists are `<ul>`/`<ol>` with `<li>`. Tables are plain `<table>` with a header row of `<th>`.
- Links: `<a href="https://...">`; external links get `rel="noopener"` when the field keeps `rel`
  (listed under its `html.attributes`).
- Images: `<img src="<media output>/<path>" alt="what the image shows">`; the path is filled in
  after the user's yes, when the image is uploaded (SKILL.md, step 7). Every one has a real `alt`.
- End with the site's call to action (the profile's blocks), then a short note on sources for a
  researched article.

## What Pages CMS's editor removes

When anyone later opens the entry in the visual editor and saves, Pages CMS sanitises the HTML
(its `html-policy.ts`). Anything it removes is lost, so never write it:

- Tags: `script`, `style`, `iframe`, `object`, `embed`, `form`, `input`, `button`, `textarea`,
  `select`, `meta`, `link`, `base`, `template`, `math`, and SVG's `foreignObject`, `use`,
  `image`, `animate`, `set`.
- Attributes other than `class`, `id`, `href`, `src`, `alt`, `title`, `width`, `height`,
  `colspan`, `rowspan`, `start`, `open`, plain SVG presentation attributes, and whatever the
  field lists under `options.html.attributes` in the model (for example `rel`, `target`). In
  particular: no `style=`, no `on...=` handlers, no `data-` attributes unless listed.
- The editor also writes widths on tables (`style` on `<table>` and `<col>`); that is the
  editor's own markup, harmless to leave in existing entries.

Embedded videos, forms and widgets need a developer, not the article.

## Blocks

Use only the blocks the profile lists, copying their markup exactly and changing the words.
Never invent a class: the site will not style it. To see a block in use, `entries_read` one
entry that has it (each read counts against the allowance). Copy the structure, not the facts
or figures in it.
