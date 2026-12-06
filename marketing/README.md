# AdmitsOnly marketing: styles and source

Everything here is code: each video or ad is an HTML page drawn frame by
frame, so any piece can be re-timed, re-worded or re-rendered exactly.

## Style 1 · "Soft Studio"

Used for: the launch video, the live-editor clip, the college research and
application tracker clips, and the v2 square ads.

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
| `video/keynote.html` | `?v=match` (profile score + matching) and `?v=pods` (Study Pods). |
| `video/daylight.html` | `?v=machine` (scoring machine + match card, sky) and `?v=rooms` (Study Pods telescope, apricot). The match list is the real output of `lib/collegeMatch.ts` for GPA 3.92 / SAT 1480. |
| `ads/ads.html` | The 10 square ads (v2). |
| `render.mjs` | Renders any of the above to MP4 or PNG. |

## Rendering

```bash
cd marketing && npm install            # fonts, once
node render.mjs video/launch.html out/launch.mp4
node render.mjs "video/launch.html?mode=short" out/live-editor.mp4
node render.mjs "video/clips.html?clip=research" out/research.mp4
node render.mjs "video/keynote.html?v=pods" out/keynote-pods.mp4
node render.mjs "video/daylight.html?v=machine" out/daylight-machine.mp4
node render.mjs ads/ads.html out/ads
node render.mjs "video/keynote.html?v=match" out/stills --keys=4,10,17   # quick stills to check a layout
```

Needs Playwright (Chromium) and ffmpeg. A 30-second video is 1,800 frames and takes about 8–10 minutes.
