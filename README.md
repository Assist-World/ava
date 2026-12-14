# Ava

**Ava writes and publishes your blog posts on Pages CMS.** By [Assist World](https://assistworld.com).

An agent skill for **Claude Code** and **Codex** that plans, writes, checks and publishes blog
posts on any website edited with [Pages CMS](https://pagescms.org), through the Pages CMS MCP
server.

You describe the post, or hand over a finished HTML file or draft. The agent reads your site's
content model and its **publishing profile** (your voice, facts and rules), drafts the post,
checks it, shows you the whole thing, and saves it only when you say so.

**Saving publishes.** Every Pages CMS save is a Git commit on the branch you choose. On most
sites that branch is the live site.

## What it does

- **Reads your content model** (`model_read`) and checks every field against it: required
  fields, select values, date formats, media paths, nested objects and lists.
- **Writes like a person.** It follows reader-first, sourced writing rules and your profile's
  voice, and it never invents statistics, quotes or client stories.
- **Plans for search.** It drafts a mini-brief first (search phrase, intent, angle, outline),
  then places the keyword where it matters, writes titles and descriptions, and runs a final
  editorial review.
- **Publishes your finished article as is.** Hand over an article you have already written and
  Ava keeps your words, fills in the fields for your OK, and gives you a short numbered list of
  what it noticed (search, facts without sources, missing links, call to action, FAQ, images...).
  You pick what to apply, or publish as is. Only the site's hard rules block publishing. It can
  look over published posts the same way.
- **Converts HTML files.** It keeps only the article from an exported or saved page, maps the
  head and byline to fields, keeps your wording, and reports what it removed.
- **Protects your HTML.** It rejects anything Pages CMS's visual editor would strip on the next
  save (scripts, inline styles, unknown attributes) and anything left over from a whole page.
- **Asks before saving.** It previews the post and waits for your yes. Updates show before and
  after. It never renames, moves or deletes entries.
- **Checks the live site.** It reads your sitemap to see which addresses are taken, finds
  related pages to link to, opens each link to make sure it works, and checks the post is live
  after publishing. Sites behind Cloudflare or another firewall block command-line downloads, so
  it uses a browser tool first (an agent browser, the app's built-in browser, Claude in Chrome).
  When nothing gets through, it asks you to open the page instead of guessing.
- **Shows it in your site's look.** It opens the draft inside a copy of one of your real post
  pages (header, hero, article styles, footer) on your computer, before anything is saved.
- **Makes the featured image.** With an image tool (Codex has one) it makes one in your site's
  style, checks the words in it, and fits it to your site's shape; otherwise it writes the
  prompt for you.
- **Remembers.** When you state a durable fact or preference, it offers to save it to the
  profile, with your approval.

## Setup

You need a Pages CMS project you can edit, with **API & MCP** access turned on by a project
manager (Settings, API & MCP), and [Node](https://nodejs.org) 18 or later for the checks,
preview and image tools (without it the agent checks by hand). The installer also uses `tar`,
which macOS, Windows 10 and later, and most Linux systems include.

**The easy way:** ask your agent (Claude or Codex):

> Install the Pages CMS publishing skill from github.com/Assist-World/ava

It downloads the latest release and installs it for both Claude Code (`~/.claude/skills`) and
Codex (`~/.agents/skills`). In the next conversation the skill checks your Pages CMS connection
and walks you through signing in.

**By hand** (macOS, Linux, or Windows with PowerShell 7):

```bash
curl -fsSL https://raw.githubusercontent.com/Assist-World/ava/main/ava/scripts/update.mjs -o update.mjs && node update.mjs install
```

In Windows PowerShell 5.1, run the two parts separately with `curl.exe`:

```powershell
curl.exe -fsSL https://raw.githubusercontent.com/Assist-World/ava/main/ava/scripts/update.mjs -o update.mjs
node update.mjs install
```

Then connect Pages CMS once, in whichever agent you use:

- **Claude app** (desktop, web or Code tab): Settings, Connectors, Add custom connector, URL
  `https://app.pagescms.org/mcp`, then Connect and sign in.
- **Claude Code in a terminal:**

  ```bash
  claude mcp add --transport http --scope user pagescms https://app.pagescms.org/mcp
  ```

  then `/mcp`, choose `pagescms`, and sign in.
- **Codex:**

  ```bash
  codex mcp add pagescms --url https://app.pagescms.org/mcp
  ```

  ```bash
  codex mcp login pagescms
  ```

  Codex's sandbox has no network by default, so the update check, the address check and the
  preview ask for approval or are skipped. To allow them, add to `~/.codex/config.toml`:

  ```toml
  [sandbox_workspace_write]
  network_access = true
  ```

**Your site's profile.** Write one from
[`templates/profile-template.md`](ava/templates/profile-template.md) (format:
[`references/profile.md`](ava/references/profile.md)). Keep it in your site's
repository as a Pages CMS file entry named `publishing-profile` (shared with your team), or
install it with the skill: `node update.mjs install --profile my-site.md` puts it in the skill's
`profiles/` folder, which updates keep and git ignores.

**Handing it to someone.** Build a fresh zip from this repository's skill folder plus only
their site's profile and logo in `profiles/`. Never zip your own installed copy: it may hold
other sites' profiles. They ask
their agent to "install the skill in this zip"; the agent runs
`node ava/scripts/update.mjs install` from the unzipped folder. Later updates come
from this repository and keep the profile. In the Claude app they can instead upload the zip
under Settings, Capabilities, Skills (no automatic updates there).

**Updates.** At the start of a conversation the skill checks this repository at most once a day
and offers to update when there is a new version. Updating installs the current `main` of this
repository. Nothing updates without a yes.
`node <skill>/scripts/update.mjs status` shows installed copies, versions, profiles and
connections.

**Developers:** clone this repository and link the folder instead
(`ln -s "$PWD/ava" ~/.claude/skills/`, same for `~/.agents/skills/`); the updater
leaves links alone.

## Use

Ask in plain words, for example:

- "Write a post about choosing a bookkeeping tool for a small law firm."
- "Publish this post: ~/Downloads/first-week.html"
- "Fix the typo in the second paragraph of /my-first-post/."

Say "ask Ava to..." or just describe the post. In Claude Code you can also type `/ava`, and in
Codex `$ava`.

## Known Pages CMS issues (3.2.2, December 2026)

Tested against hosted Pages CMS on a throwaway branch:

| Create with | Result |
| --- | --- |
| `content` (fields), no file name | `operation_outcome_unknown`; nothing committed |
| `content` (fields), with file name | `operation_outcome_unknown`; nothing committed |
| `source` (file text), no file name | "Entry extension does not match its content schema": the template's `{primary}` is not read from raw text, so the name becomes `.md` |
| **`source` (file text), with file name** | **works**; the file is committed byte for byte |

So the skill builds the file text with `scripts/build-source.mjs` and creates with `source` plus
`filename`. That needs the collection to allow custom file names, once, in `.pages.yml`:

```yaml
    filename:
      template: "{primary}.md"
      field: create
```

Without it, Pages CMS answers "Custom filenames are disabled for this collection", and the skill
offers the manual route (the web app's **Add an entry** with a typed file name). The web editor
has the same `{primary}` problem: leaving its file-name box empty gives the extension error.

Updating with `source` is the same raw route; at the time of writing it was not yet re-tested
through the MCP.

## Usage allowance

Every MCP read, write and upload counts against the project's monthly allowance (1,000
operations on the Free plan, shared by everyone). One new post with two images uses about 8 to
10. Editing in the Pages CMS web app does not count.

## Files

| Path | What it is |
| --- | --- |
| `ava/SKILL.md` | The workflow the agent follows |
| `ava/references/profile.md` | The site profile format and the checker's `json` keys |
| `ava/references/writing.md` | Voice-neutral writing rules |
| `ava/references/seo.md` | Mini-brief, titles and descriptions, structure, links, final review |
| `ava/references/rich-text.md` | HTML that survives Pages CMS's editor |
| `ava/references/review.md` | Reviewing a finished article: suggestions, not rewrites |
| `ava/references/html-file.md` | Turning a whole HTML page into an entry |
| `ava/references/live-site.md` | Reading the live site: free addresses, sitemap, internal links, firewalls |
| `ava/templates/profile-template.md` | Start here for your site |
| `ava/scripts/check-post.mjs` | The checker (no dependencies) |
| `ava/scripts/build-source.mjs` | Turns a checked payload into the entry's file text |
| `ava/scripts/preview.mjs` | Shows a draft inside a copy of a real post page |
| `ava/scripts/fit-image.mjs` | Crops and pads a featured image to the site's shape (sips or ImageMagick) |
| `ava/scripts/update.mjs` | Install, update check, update, status |
| `ava/references/images.md` | Featured and article images |
| `ava/release.json` | Version and where updates come from |
| `ava/profiles/` | Installed site profiles (ignored by git) |
| `ava/agents/openai.yaml` | Codex display name and MCP dependency |

## Credits

The writing and review rules, and some of the checker's draft-quality checks, adapt ideas from
[Sam](https://github.com/every-app/sam) by Every App (MIT). See [NOTICE](NOTICE).

Not affiliated with Pages CMS.

## License

MIT. See [LICENSE](LICENSE).
