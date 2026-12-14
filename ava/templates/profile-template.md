# Publishing profile: <Site name>

Read by the ava skill before it writes anything for this site. Keep it short and
factual. Date every fact. Only people who own the site should change it.

## Site

- Name: <Site name>
- Live site: https://example.com
- What the business does, in two sentences:
- Readers (who they are, what they want from the blog):

## Publishing

- Repository: <owner>/<repo>
- Live branch: main (a save there is public in a few minutes)
- Collection: posts
- A post's address: `https://example.com/<file name without extension>/`
- Media folder pattern: `<year>/<month>` under the media input folder
- Always set: title, excerpt, date, author, body
- Never set: <fields only imported content has>
- Dates: <time zone>; the site has no scheduling, so use the current time.

## Voice

- Tone:
- Person (we / I / neutral):
- Prefer these words:
- Avoid these words:
- Punctuation rules:
- Call to action: <where it goes, its wording>

## Facts

Facts the writer may state about the business. Anything not listed here must be asked for.

| Fact | Value | Source | Checked |
| --- | --- | --- | --- |
| Price |  | <page or person> | <date> |

## Rules

- Never:
- Competitors: <how to compare them fairly; what may and may not be said>
- Ratings and reviews: <allowed or not>

## Blocks

HTML blocks the site styles. Copy exactly; change only the words.

```html
<div class="callout"><p>...</p></div>
```

## Featured image

- Shape: <width x height>, <how the site crops it>
- Look: <describe the site's featured images: layout, colours, people or objects, text on it>
- Examples: <two or three URLs of recent featured images>
- Logo files (beside this profile, given to the image tool as references): <site>-logo.png
- Never: <logos of others, real people, ratings...>
- File name: `<slug>-featured.jpg`

## Internal links

- https://example.com/pricing/ : when the reader is weighing cost
- https://example.com/contact/ : the call to action

## Checks

```json
{
  "site": "https://example.com",
  "urlPattern": "https://example.com/{slug}/",
  "sitemap": "https://example.com/sitemap.xml",
  "branch": "main",
  "collection": "posts",
  "requiredFields": ["excerpt", "body"],
  "limits": { "title": { "max": 60, "level": "warn" }, "description": { "max": 160 } },
  "timezone": "UTC",
  "noFutureDates": true,
  "allowedClasses": ["callout"],
  "noDashes": false,
  "noRatings": false,
  "banned": [],
  "internalHosts": ["example.com"],
  "imageField": "image",
  "image": { "canvas": "1600x1000", "background": "FFFFFF", "format": "jpg" },
  "preview": {
    "page": "https://example.com/an-existing-post/",
    "rules": [
      { "selector": "h1", "field": ["title"], "as": "text" },
      { "selector": "article", "field": "body", "as": "html", "faq": true }
    ]
  }
}
```

## Notes

- <date>: <remembered fact or preference, and who said it>
