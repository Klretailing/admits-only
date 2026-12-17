# AdmitsOnly marketing: styles and source

Everything here is code: each video or ad is an HTML page drawn frame by
frame, so any piece can be re-timed, re-worded or re-rendered exactly.

## Owner's preference (read first)

1. **Soft Studio** is the favourite ("I love this style"). Use it by default.
2. **Keynote Night** was well liked ("brilliant") for keynote-feel pieces.
3. **Daylight Pop** was tried last and is the least preferred: the owner
   preferred the earlier videos. Don't use it unless asked; individual
   ideas from it (a telescoping zoom, a factory/conveyor metaphor) can be
   borrowed into the other styles if a brief calls for them.

## How a video gets made

1. **Brief → beats.** One message per scene, 4–7 scenes, 15–33 s. Hook in
   the first 2 s, end card last. Write the on-screen words first; they are
   short (2–5 words per headline).
2. **Check every claim against the product** before drawing it: the
   feature exists (grep the code), numbers are real (170 colleges, 292
   essays, the College Match engine's actual output), and anything
   illustrative (names, chat messages, scores) looks illustrative and is
   called out to the owner. If the video needs a feature, build it first.
3. **Build one HTML composition** per video (or one file with `?v=`
   variants): 1080×1920, `window.render(t)` a pure function of time,
   `window.DURATION`, `window.ready` (fonts loaded). Shared helpers: easing
   set, `words()` per-word reveal, `fade()`, `split()`, a seeded `rng`.
4. **Stills before frames.** Render 15–30 key moments
   (`--keys=`), tile them into a contact sheet, look at every one, fix,
   repeat. Then look at two or three frames at full size for text quality.
5. **Render** at 60 fps (`render.mjs`, or two in parallel with separate
   frame folders), encode H.264 crf 16–17, yuv420p, +faststart. Make a
   1.5 fps contact strip of the final MP4 and check it before sending.
6. **Deliver** the MP4s with a note: length, no audio (add licensed music in
   TikTok/CapCut), what is real vs illustrative. Commit the source here.

**Pacing (owner's feedback: "slow it down so people can read it").** Every
text-heavy moment must sit still, fully revealed, long enough to read
before anything moves on: about 1 s plus 0.25 s per word of body text,
1.5–2.5 s for a card full of copy, never less than 0.6 s for a headline.
Don't stretch the whole video; motion should stay snappy. Add reading
pauses instead: `stories.html` runs its choreography on "story time" and
inserts `holds` (pause here for N s) and `slows` (play this stretch at a
lower rate) through `storyTime()`, while the background, caret and cursor
idle keep moving on video time, so a pause never looks frozen. Place holds
after everything has landed and before the cursor moves, never in the
middle of a tap ring or a count-up. Fast-forwards are fine only for
repeated content (e.g. skipping quiz questions 3–6).

Gotchas learned the hard way:

- Measure DOM sizes (`offsetHeight`) only while the element is displayed;
  inside a `display:none` scene everything measures 0.
- `clip-path` is in the element's own, pre-transform coordinates. Divide by
  the scale when clipping a scaled layer (portal/telescope transitions).
- Don't put `will-change` on a layer you zoom into, or text rasterises
  blurry; plain transforms re-rasterise crisply on every frame.
- Keep text inside the TikTok safe area: below the top 10%, above the
  bottom 20% (y 192–1536 on a 1920-tall frame).
- Count-ups and progress must end exactly on the real number.
- Put `position:absolute` on anything placed with `left/top`; a missing one
  drops the element into the corner.

## Style 1 · "Soft Studio"

Used for: the launch video, the live-editor clip, the college research and
application tracker clips, the Career Roadmap video, the student-story video,
and the v2 square ads.

| | |
|---|---|
| Look | Light and airy. Pastel gradient washes (lavender, blush, mint, sky) on near-white, slow drifting colour blobs, lots of space. Product UI as white cards with soft, layered shadows. |
| Type | **Inter Tight** (weight ~640, tracking −0.04em) for headlines. Exactly one emphasis word per headline in **Instrument Serif italic**, same colour as the rest. A quieter grey second line. **Inter** for UI text. |
| Colour | Colour lives only in the product: green for done or strong, amber for to-do, blue for information, red only for errors. Headlines stay black. |
| Motion | Words rise into focus one at a time (blur to sharp, upward, ~60 ms stagger, expo-out). Cards slide up from a slight scale and blur; scenes leave by blurring and scaling a touch. One card morphs into the next (shared element). Springs for the logo and buttons. Numbers count up, bars fill, checks draw themselves. A cursor glides on a soft arc and clicks with a ripple. |
| Format | 1080×1920 at 60 fps, 15–43 s. Hook in the first 2 s. End card: logo, headline, "Try it free · admitsonly.com" button with a click. Keep content out of the top 10% and bottom 20% (TikTok UI). |

Ask for it as: *"Soft Studio style."*

## Style 2 · "Keynote Night"

Used for: the profile score and college matching video, and the Study Pods video.

| | |
|---|---|
| Look | A near-black stage (#05060b) with slow aurora glows (violet, azure, mint or pink), drifting particles and fine film grain. Frosted glass panels with a thin light border and an inner highlight, floating in 3D, with light sweeping across them. Data drawn on canvas with glow: activity rings, an isometric heat landscape, orbits. |
| Type | **Geist** in two weights per headline, light (300) and bold (700), tracking −0.05em; the bold words are lit with a white → lavender → ice-blue gradient. **Geist Mono** for numbers and small uppercase labels. |
| Motion | Words emerge from blur and settle from a slight scale. Objects fly in from depth and rotate gently; the camera drifts. Light trails connect inputs to results. Numbers count up. Scenes dissolve with blur. |
| Format | 1080×1920 at 60 fps, about 30 s, same end card and safe areas as Style 1. |

Ask for it as: *"Keynote Night style."*

## Style 3 · "Daylight Pop"

Used for: the scoring-machine video (profile cards → machine → conveyor →
match card) and the Study Pods "telescope" video.

| | |
|---|---|
| Look | A bright, saturated background that stops a scroll: sky blue with soft clouds and a sun glow, or apricot / light orange. White objects with soft shadows, built like toys: a machine with a hopper, gears and a score display; a conveyor belt; a flip board; paper planes; vote balls in tubes. |
| Type | **Geist** light (300) + bold (700) in deep navy (sky) or deep indigo (apricot), with a hand-drawn marker underline under the key word (orange on sky, violet on apricot). **Geist Mono** for numbers and labels. |
| Motion | The camera *telescopes*: it starts zoomed into one detail and pulls out, or dives into an element until that element becomes the next scene (a "#" tunnel, a flip-board tile, the match card, an iris into a school badge), then rewinds back out. Between scenes: diagonal blinds, a 3D cube turn, a liquid wave. Objects have weight: springs, squash on landing, gravity. |
| Format | 1080×1920 at 60 fps, about 31–33 s, same end card and safe areas as the other styles. |

Ask for it as: *"Daylight Pop style"* (say *sky* or *apricot*).

## Rules for every piece

- Show only what the product does. If a video needs a feature, build the feature first (the "Me and three freshmen…" grammar rule was added to `lib/grammarCheck.ts` for the live-editor clip).
- Facts must be checkable: school data comes from `lib/schoolData.ts`; counts are real (170 colleges on the College Map, 292 essays by admitted students); consulting claims are only the ones the owner confirmed (12+ years, 500+ families, 98% retention, 15+ states; admits to Stanford, Georgia Tech, Michigan, Northeastern), never a guarantee of admission.
- Fit scores, students and messages are illustrative. No invented platform metrics (online counts, member counts, sign-up numbers).
- Students appear as first name and last initial, as in the community channels.
- Videos render without audio: add licensed music in TikTok Ads Manager or CapCut.

## Files

| File | What |
|---|---|
| `video/launch.html` | Launch video (Soft Studio). `?mode=short` renders the live-editor cut. |
| `video/clips.html` | `?clip=research` (College Map → list) and `?clip=tracker` (to-dos). |
| `video/stories.html` | `?v=career` (Career Roadmap: quiz → matches → path → honest version) and `?v=story` (a student's fall: activities, deadlines, Story Builder, drafts, submitted). Career data is `lib/careerRoadmaps.ts` verbatim. |
| `video/keynote.html` | `?v=match` (profile score + matching) and `?v=pods` (Study Pods). |
| `video/daylight.html` | `?v=machine` (scoring machine + match card, sky) and `?v=rooms` (Study Pods telescope, apricot). The match list is the real output of `lib/collegeMatch.ts` for GPA 3.92 / SAT 1480. |
| `ads/ads.html` | The 10 square ads (v2). |
| `banners/youtube.html` | YouTube channel art, 2560×1440 (Soft Studio). Logo and words sit in the 1546×423 phone-safe centre; one product card each side fills the desktop strip; the rest only shows on TV. `?guide` draws the crop boxes. Output: `brand/youtube-banner.png`. |
| `render.mjs` | Renders any of the above to MP4 or PNG. |

## Rendering

```bash
cd marketing && npm install            # fonts, once
node render.mjs video/launch.html out/launch.mp4
node render.mjs "video/launch.html?mode=short" out/live-editor.mp4
node render.mjs "video/clips.html?clip=research" out/research.mp4
node render.mjs "video/stories.html?v=career" out/career-roadmap.mp4
node render.mjs "video/keynote.html?v=pods" out/keynote-pods.mp4
node render.mjs "video/daylight.html?v=machine" out/daylight-machine.mp4
node render.mjs ads/ads.html out/ads
node render.mjs banners/youtube.html brand                              # brand/youtube-banner.png
node render.mjs "video/keynote.html?v=match" out/stills --keys=4,10,17   # quick stills to check a layout
```

Needs Playwright (Chromium) and ffmpeg. A 30-second video is 1,800 frames and takes about 8–10 minutes.
