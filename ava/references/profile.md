# The site profile

One Markdown file per site. People read the prose; the checker reads the one `json` block under
"## Checks". Start from [../templates/profile-template.md](../templates/profile-template.md).

## Where it lives

**Shared (recommended):** in the site's repository, exposed to Pages CMS as a file entry named
`publishing-profile`, so every editor and agent reads the same version, it is versioned, and
editors can change it in the Pages CMS web app too. Add to `.pages.yml` under `content`:

```yaml
  - name: publishing-profile
    label: Publishing profile (for AI agents)
    type: file
    path: docs/publishing-profile.md
    format: yaml-frontmatter
    fields:
      - name: body
        label: Profile
        type: text
```

It is then readable by anyone with read access to the project in Pages CMS. Keep internal
policy there only if the repository is private.

**Installed with the skill:** a file in the skill's `profiles/` folder (for example
`profiles/my-site.md`). `scripts/update.mjs install --profile <file>` puts it there, and updates
keep it. Good for a profile you hand to one person in a zip.

**Local:** a `profile.md` the user keeps beside their work, or any path they name.

## Sections

| Section | What goes in it |
| --- | --- |
| `## Site` | Site name, live URL, what the business does, who the readers are. |
| `## Publishing` | Repository (`owner/name`), live branch, collection name, how a post's address is formed from its file name, media folder pattern, which fields to always set and which never to set. |
| `## Voice` | How the site sounds, words to prefer and avoid, punctuation rules, CTA style and destinations. Overrides the defaults in `writing.md`. |
| `## Facts` | Facts about the business the writer may state, each with its source and date (prices, guarantees, numbers). Anything not here must be asked for. |
| `## Rules` | Things that must never appear (legal, platform or brand constraints), and how to treat competitors. |
| `## Blocks` | Ready-made HTML blocks the site styles (class names and short examples). |
| `## Featured image` | The look of the site's featured images, with two or three example image URLs, the logo files (kept beside the profile), the shape, and the file naming. |
| `## Internal links` | Pages worth linking and when. |
| `## Checks` | One `json` block for the checker (below). |
| `## Notes` | Anything remembered later, dated. |

## The `json` checks block

Every key is optional. Unknown keys are ignored.

```json
{
  "site": "https://example.com",
  "urlPattern": "https://example.com/{slug}/",
  "branch": "main",
  "collection": "posts",
  "bodyField": "body",
  "requiredFields": ["excerpt", "body"],
  "neverSet": ["legacyId"],
  "limits": { "title": { "max": 60, "level": "warn" }, "description": { "max": 160 } },
  "slugMaxLength": 70,
  "timezone": "America/New_York",
  "noFutureDates": true,
  "allowedClasses": ["answer", "cta"],
  "noDashes": true,
  "noRatings": true,
  "banned": [{ "pattern": "competitorx", "message": "never mention CompetitorX" }],
  "requireInBody": [{ "pattern": "class=\"[^\"]*\\bcta\\b", "message": "no closing call to action", "level": "warn" }],
  "faqField": "faq",
  "internalHosts": ["example.com"],
  "imageField": "image",
  "image": { "content": "1600x800", "canvas": "1600x1000", "background": "FFFFFF", "format": "jpg" },
  "preview": {
    "page": "https://example.com/an-existing-post/",
    "rules": [
      { "selector": "h1", "field": ["title"], "as": "text" },
      { "selector": "article .post-body", "field": "body", "as": "html", "faq": true },
      { "selector": "article img.featured", "field": "image", "as": "src", "removeClosest": "figure" },
      { "selector": "nav.toc ol", "as": "toc" }
    ]
  }
}
```

| Key | Effect |
| --- | --- |
| `bodyField` | The rich-text field holding the article (default: the model's first `rich-text` field). |
| `requiredFields` | Must be non-empty, on top of the model's `required` fields. |
| `neverSet` | Must not appear on a new entry. |
| `limits` | Character limits per field: `min`, `max`, `level` (`error` default, or `warn`). |
| `timezone`, `noFutureDates` | Date fields in the future (in that zone) are an error. |
| `allowedClasses` | Classes outside this list get a warning (the site does not style them). Omit to skip. |
| `noDashes` | Em and en dashes in any text are an error on new entries. |
| `noRatings` | Star scores and "rated x out of 5" are an error on new entries. |
| `banned` | Regular expressions (case-insensitive) that are an error on new entries. |
| `requireInBody` | Regular expressions the article should contain (`level` `warn` or `error`). |
| `faqField` | A list field holding a FAQ; an FAQ in the article as well is an error. |
| `sitemap` | The site's sitemap (or sitemap index) URL, for the list of live pages ([live-site.md](live-site.md)). Default: `<site>/sitemap-index.xml`, then `<site>/sitemap.xml`. |
| `internalHosts` | Hosts counted as internal links (trailing slash advice, no `rel` needed). |
| `imageField` | The field holding the featured image (default `image`). |
| `image` | The featured image shape for `scripts/fit-image.mjs`: `content` (crop the picture to this size), `canvas` (then pad it to this size), `background` (pad colour, hex), `format` (`jpg` or `png`). |
| `preview` | Settings for `scripts/preview.mjs` (below). Omit it and the skill previews as text. |

## The preview settings

`scripts/preview.mjs` copies one existing post page (`page`: a URL, or a saved `.html` file with
`base`, the site's URL) and adds a script that swaps that post's parts for the draft's in the
browser. Pick a post that shows every part a new post can have (label, lead, badges, image).

Each rule: `selector` (CSS, first match is the main one), `field` (a field name, or a list where
the first one with a value wins) and `as`:

| `as` | Does |
| --- | --- |
| `text` | Sets the text. With `accent` (a field name) the accent words keep the page's own `<span>`. Keeps a leading icon. |
| `html` | Sets the inner HTML (the article). `faq: true` appends the `faqField` questions; `wrap` (`{"table": "<div class=\"x\"></div>"}`) wraps elements; `clearAfter: true` removes the later siblings (a page split into parts) except those matching `keepAfter`. |
| `src` | Sets an image (`--image` gives a local file before upload); `removeClosest` names the wrapper to remove when there is no image. |
| `list` | Fills a list from an array field, cloning the first item. |
| `toc` | Rebuilds a contents list from the draft's `h2` headings. |
| `attr:<name>` | Sets an attribute. |

An empty field removes the element (`ifEmpty: "keep"` keeps the page's own). The script also
provides `$date` (Month D, YYYY), `$minutes` ("N min read", with `wordsPerMinute`) and `$meta`
(both, as a list) for rules to use. `remove` lists selectors to drop from the page.
