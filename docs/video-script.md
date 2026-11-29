# Demo video script — Dependency Graveyard (target: 2 min 40 s, max 3:00)

Voiceover tone: slightly theatrical, as if presenting a haunted-house tour. Visual: the app fills the frame, dark graveyard scene. Sound ON for the recording so the wind/shovel/chime audio is audible.

## 0:00–0:15 — Hook (app on screen from second 0)
VISUAL: Landing page — night graveyard, blood moon, drifting fog, iron gate. Mort the ghost tips his lantern.
VOICEOVER: "Every package.json is a graveyard. Most of your dependencies are dead, deprecated, or dangerous — you just can't see them. Dependency Graveyard shows you."
ON-SCREEN TEXT: "Your package.json is a graveyard."

## 0:15–0:40 — The scan, live
VISUAL: Click the "Legacy Express app" sample. Mort starts digging; creatures stream into the graveyard one by one, shovel thud per grave. Zoom/hover across a zombie, a vampire coffin, a tombstone.
VOICEOVER: "One click, no setup. Live data from the npm registry, download stats, and the OSV vulnerability database. Zombies are deprecated packages still shuffling through your tree. Vampires carry real CVEs — the bigger the coffin, the worse the severity. Tombstones haven't shipped in three years. Ghosts are versions left behind."
ON-SCREEN TEXT: creature names as they appear (request, lodash, moment...)

## 0:40–0:55 — The score
VISUAL: Moon gauge fills red; verdict "Cursed" appears. Click a filter chip — scene filters.
VOICEOVER: "The haunting score tells you how bad it is — this one is cursed."

## 0:55–1:35 — The signature moment: resurrection ritual
VISUAL: Click the zombie `request`. Autopsy panel opens (creak): deprecation message, last publish, downloads, CVE list. Click "Perform the ritual". The zombie dissolves into light, a lantern rises, the blood moon visibly recedes, the score ticks down. Open the Rituals tray: copy-all-commands, then download the patched package.json and flash it on screen — `request` is gone, `got` is in.
VOICEOVER: "Every autopsy ends with a resurrection ritual — the maintained replacement, one click to rehearse the fix. Watch the graveyard heal. And this isn't theater: download the patched manifest and the dead dependency is really gone, replaced by what the community uses today."

## 1:35–1:55 — Share and export
VISUAL: Copy the share link; open it in a new tab — same graveyard reloads. Export the death certificate markdown; flash it.
VOICEOVER: "Share the exact graveyard with a link. Export the death certificate for your issue tracker."

## 1:55–2:30 — Built with Kiro (required)
VISUAL: quick cuts of the repo: `.kiro/specs` requirements/design/tasks, steering docs, gravedigger agent JSON, the typecheck hook in action, one fast-check property file, the mcp/ folder.
VOICEOVER: "Everything was built with Kiro, spec-first: four steering documents, a full requirements-design-tasks spec with thirteen correctness properties encoded as property-based tests, a custom implementer agent with a typecheck-on-write hook, and the project even ships its own MCP server so Kiro can exhume dependencies in any conversation."

## 2:30–2:40 — Close
VISUAL: wide shot of the full graveyard, fog rolling. Fade to title card: repo URL + live demo URL.
VOICEOVER: "Dependency Graveyard. Open source, live today. How haunted is your project?"
ON-SCREEN TEXT: dependency-graveyard.surge.sh — github.com/Shijas786/dependency-graveyard

## Recording notes
- Browser at 1440x900, dark tab strip, bookmarks bar hidden.
- Enable sound toggle before recording; system audio captured.
- The legacy sample scan takes ~30-45 s live: start recording after clicking, let it stream — the streaming IS the demo.
- If a scan stalls on network, re-record rather than edit around it; judges watch for real behavior.
