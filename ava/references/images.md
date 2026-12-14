# Images

## Featured image

Every new post gets one unless the user says no. Follow the profile's `## Featured image`
section for the look; it wins over anything here.

1. **Source.** In this order:
   - The user gave an image: use it. Do not alter what it shows.
   - You have an image generation tool (Codex has one; Claude Code does not unless a plugin or
     MCP server adds it): write a prompt from the profile's look and the post's subject, and
     give the tool reference images: the site's **logo files** (below) and one or two of the
     profile's example images. Never ask for another brand's logo, a real person, or text you
     have not checked.
   - Neither: write the prompt for the user to paste into an image tool they use (ChatGPT,
     Gemini, Canva...), and ask them to send the result back. Say the shape to ask for.
   **The logo.** Never let the model draw the site's logo from memory: it comes out wrong. Use the
   logo files the profile names (kept beside the profile, in `<skill>/profiles/` or the site
   repository) as reference images, and ask the tool to reproduce them exactly. If the profile
   names none, ask the user once for their logo (a PNG with a transparent background, or SVG,
   at least 500px wide; a wordmark and the icon alone if they have both), save it beside the
   profile as `<site>-logo.png`, and offer to add it to the profile's `## Featured image`. If
   the tool cannot take reference images, or the user has no file, leave the logo out.
2. **Look at it** before showing it. Read every word in the image letter by letter (titles,
   labels) and compare the logo with the logo file, shape by shape. If anything is wrong, say
   exactly what and offer another try.
3. **Fit it** to the site's shape, when the profile's `image` settings say so:

   ```
   node <this skill's folder>/scripts/fit-image.mjs <image> <slug>-featured.jpg --content <WxH> --canvas <WxH> --background <hex>
   ```

   It uses `sips` (macOS) or ImageMagick. Without either (exit 2), upload the image as it is
   when it is under 4 MiB and say it was not resized.
4. **Show it** in the preview (`preview.mjs --image <file>`) or as a file, and get the user's yes
   with the rest of the post.
5. **Upload** after the yes, with the post's other images (SKILL.md, step 7). Set the image
   field to the returned path with the media `output` prefix.

## Images in the article

- Only images the user gave, or ones you made and they approved. Never hotlink an image from
  another site.
- One idea per image; a short alt text that says what it shows (not "image of").
- About 1600px wide at most, under 4 MiB, lowercase hyphenated file names.
