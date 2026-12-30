Notes for working on the plugin itself. What it is for and how to use it is in the [README](README.md).

## How Worldkeep works inside

The globe and timeline from the World Builder Mac app, inside Obsidian, read live from the vault's notes and edited there. The whole plan is in the Mac app's folder, in `Obsidian Plugin Plan.md`.

### What it does
- **World** (a globe or a flat map) and **Calendars** (the timeline) each open in a tab of their own, from the left ribbon or the command palette.
- In reading view, the notes that hold them show the real thing in place of the plain stand-in.
- Both read the notes themselves, and follow a change in the vault about a second later.
- On the globe: pins, places (name, sort and days), paths and layers can be added and changed, each with an Undo. Right-click it, or use the buttons at the top right of its tab. Flat maps save as pictures.
- **Days and Events** lists the long events, what happened on one day, the spans (births, deaths, beginnings and ends), the movements and the days. Whatever you choose is shown in its day, and a day is changed in one card: its story, events, spans and movements. **New day** makes one, or adds to the one there is. **New event** adds something that happened, on one day or over years. The command **Write about a day** adds to a day's note, with tags, and offers names while you type.
- **Find** and **Filter** are buttons at the top right of both the world and the timeline.
- **World settings**, at the top right of the World tab, says whether the world is a globe or flat, its size, map, ocean colour, ice, clouds and how far one travels in a day. It is kept in `Worldkeep/World.json`; without that file it is a globe as it always was.
- **Calendar settings**, at the side of the Calendars tab, sets what each calendar is called, its months and their days, how its dates are written, and when one hands over to the next. They are kept in `Worldkeep/Calendars.json`. A new vault has one plain calendar. No change is saved that would leave a day's note without a date.
- The world's pictures are made here whenever a map changes.
- **Items** and **Lore**: a page for each, with its picture, kind, places, who carries it and the days that tell of it. A note is one of these if it says `type: item` or `type: lore`, wherever it is.
- Worldkeep's page in Obsidian's settings turns each of these on or off. What is off isn't shown or asked for, and no note changes.
- **Campaigns**: a page for each campaign and one shot, with its picture, story, characters, players and sessions, and for each session what happened, who played, monsters, goals and XP. These notes are known by their type (`campaign`, `one shot`, `session`, `player`), wherever they are. **Statistics**: the graphs of them all. **Characters**: everyone in the world, with their portrait, tokens, character sheets (files kept as they are, or links) and stat blocks; a birth or death given there is written on the timeline. A note is a character if it says `type: character`, wherever it is. Every note needs its `type`: no folder or name stands in for one. **Beasts and goals**: stat blocks, pictures and tokens. **Places**: shops, taverns, farms and temples, rolled from built-in lists.
- **Days**: any note with `type: day`, `calendar: Serahic` and `day: 1068-08-14` is a day on the timeline, whatever it is called and wherever it is. **New day** makes one.
  - Items move as characters do, by lines under Movement in a day's note, which "Move it" on an item's page writes: `- [[Sword]] is with [[Ann]]`, `- [[Sword]] arrives [[Darth]] | boat` or `- [[Sword]] leaves [[Darth]] with [[Ann]]`. With someone, it goes wherever they go until its own next line. On the map it is a diamond with a gold edge, which leaves no line behind it, and its tokens have a gold ring.
- **Events**: a tab with everything that happened. Something on one day is a line under Events in that day's note. Something longer is a note with `type: event`, `kind`, `start`, `end` and `places`. The kind `era` divides the whole timeline. The others can have a `colour`, chosen on their card, for the timeline and the map. One on a single day keeps its colour at the end of its line, as `%%colour 7fb2ff%%`, which isn't shown to readers.
- **Maps of places**: any place can have a map of its own, with `map: "[[Picture.png]]"` and `map width:` in km in its note, and `map regions:` for a second picture with each region in its own colour. Each map has pins and paths of its own: a pin says which with `in`, and a layer's file with `<meta name="map" content="The Place">`.
- **Town maps**: a `wb-map` block in a note, with the picture on its first line and a line for each pin, such as `0.5 0.25 [[Path/To/Note]]` or `0.5 0.25 South Gate`. Right-click the map to change its pins. They follow renamed notes.
- **Get the website ready** (command palette, or the "…" menu of the globe and timeline) updates what Obsidian Publish shows: the timeline and globe pages, the graphs, and Worldkeep's own parts of `publish.js` and `publish.css`. Once that is done, the two pages follow by themselves: a few seconds after a pin or the world's settings change, and half a minute after anything else. They still have to be published in Obsidian.
- A character has a **primary and a secondary colour**, kept as `colour` and `secondary colour` in the note. The token maker picks them from the picture, and the ring and the marker on the map blend from one into the other.
- Everything takes its colours and fonts from the theme, in Obsidian and on the site. Only the stat blocks have their own.

### Working on it
- `npm install` once.
- The globe and timeline are in `src/shared`. They run in Obsidian and on the website, so they use nothing of Obsidian's.
- `pour` puts written HTML on the page there, without anything in it that could run. Don't use `innerHTML`.
- `npm run build` checks the code and makes `dist`, the three files for a vault's `.obsidian/plugins/worldkeep` folder.
- `npm test` runs the quick tests.
- To release, put the version in `manifest.json`, `package.json`, `package-lock.json` and `versions.json`, and push a tag of the same name whose message says what is new: `git tag -a 1.2.3 -m "- What is new"`. GitHub builds it, stamps the files as made from this code and releases them.
- `npm run try:edits`, `try:maps`, `try:sessions`, `try:campaigns`, `try:bars`, `try:beasts`, `try:characters`, `try:colours`, `try:things`, `try:features`, `try:places`, `try:days`, `try:events`, `try:filters`, `try:plan`, `try:calendars`, `try:years` (an empty folder too), `try:world`, `try:flat`, `try:new` (give it an empty folder) and `try:website` each try one part in the same way.
- `npm run try <copy of a vault> <folder> [the Mac app's globe data]` opens a second, separate Obsidian on a **copy** of a vault, checks both views and every kind of edit and its undo, and saves pictures. It clears the copy's other plugins.
