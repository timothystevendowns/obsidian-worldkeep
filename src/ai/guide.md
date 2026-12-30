Worldkeep is an Obsidian plugin that shows a world's notes on maps and calendars. It reads plain Markdown notes. This is how they have to be laid out for it to understand them.

## How to work with a world

- **With Worldkeep's own tools**, call `world_guide` first. Then use `add_place`, `add_character`, `add_thing`, `add_stat_block`, `add_event`, `add_journey`, `add_to_day`, `add_campaign` and `add_session` to make things. They put every note and line where it belongs.
- **With only the files**, read the world's own settings first: `Worldkeep/Calendars.json` for the months of each calendar, `Worldkeep/Places.json` for the types of places, and `Worldkeep/Factions.json` for the kinds of factions. A file that is missing means the usual ones. Then write notes by the rules below.
- **Look before you make anything.** It may be there already, under a slightly different name.
- **Make places before the people, events and journeys that name them**, so that every link leads somewhere.
- **Keep to what the person asked for.** Don't make up gods, dates or deaths to fill gaps. Ask, or leave them out.
- **Never delete or rename notes yourself.** Links and pins only follow a note that is renamed inside Obsidian.
- **Pin the places once there is a map**, or nothing shows on it and nobody moves. Look at the map with `look_at_map` first, and pin each place where it is drawn or named, with `put_pins`. Look at the map in parts, as small names are easier to read there. Where a place isn’t on the picture, put it where it belongs beside those that are. Then look at a small part with a pin in its middle, to see that it stands where it should. If the person gives you a map, put it in the vault with `add_picture`, and then use `set_map`.
- **When someone pastes a picture in the chat** or says where their pictures are, call `add_picture` straight away, before anything else is copied. It puts the picture in the vault. A whole folder can be brought in at once.
- **Pictures have to be in the vault before they are used.** `find_notes` with the kind `picture` lists them. Then `portrait` in `add_character` and `picture` in `add_thing` use one by its name. For a note that is there already, put `![[Picture.png]]` on a line of its own above the first heading, with `edit_note`.
- **Make stat blocks with `add_stat_block`**, never by hand. Leave `Worldkeep/Pins.json` to these tools too.
- **When you are done**, call `check_world`, or read the days you changed again, as a line that is wrong is skipped without a warning.

## The rules that matter most

1. **`type` decides what a note is.** Folders and file names are free, as long as the note's properties have a `type`.
2. **Properties start on the very first line**, between two lines of `---`, with their names in small letters: `type`, not `Type`.
3. **What happens in time goes in day notes**, not in the notes of the people it happened to. Births, deaths, journeys and events are all lines in the note of their day.
4. **Those lines have to be written exactly right**, and every link in them has to lead to a note that exists. A line that is wrong is skipped without a warning.
5. **A note without a `type` is left out**, wherever it is. No folder is special. A day with `publish: false` is left off the calendar.

## What `type` can say

| `type` | What it is |
| --- | --- |
| `world`, `region`, `city`, `town`, `forest`… | A place. Any type in the place settings counts, including your own. |
| `character` | Someone |
| `item` | An item |
| `faction` | A faction, religion, god or culture. `kind` says which. |
| `lore` | Lore. `kind: species` and `kind: creature` say what a stat block can be. |
| `day` | A day on a calendar |
| `event` | Something that lasted more than a day, or an era |
| `campaign`, `one shot`, `session`, `player` | What is played, and by whom |
| `stat block`, `goal` | What a session's XP comes from |

Every note that is part of the world needs a `type`. Without one it doesn't count, whatever its folder or its name. Folders can be laid out in any way.

## Days

```
---
type: day
calendar: Common Reckoning
day: 1353-04-12
---
What happened, in your own words.

## Events
- The party storm the tower | [[Oakford]]

## Span
- [[Ann]] is born in [[Oakford]]

## Movement
- [[Ann]] leaves [[Oakford]] | horse
```

- `day` is always year-month-day in numbers, whatever the calendar's months are called.
- `calendar` can be left out. The day is then in the last calendar in the list.
- The file can have any name.

### Events

- One line for each: what happened, then `|` and one place. The place can be left out.
- The `|` is only for the place, so it can't be in the words, except inside a link.
- A colour can go at the end as `%%colour 7fb2ff%%`, without a `#`.

### Span

- `[[Ann]] is born in [[Oakford]]`, `[[Ann]] appears in [[Oakford]]` or `[[Ann]] dies in [[Oakford]]`. The place can be left out.
- `[[The Sword]] is made in [[Oakford]]` or `[[The Sword]] is destroyed in [[Oakford]]` is for things.
- `[[Oakford]] begins` and `[[Oakford]] ends` are for places. The map goes by these lines, so `start` and `end` in the place's note aren't enough by themselves.
- `[[A Tower]] moves to [[Oakford]]` is for places that move.

### Movement

- `[[Ann]] leaves [[Oakford]] | horse`, and on the day of arriving, `[[Ann]] arrives [[Elmbridge]] | horse`.
- The way is one of `foot`, `horse`, `boat`, `air` or `teleport`. It has to be there, unless the line says whom they go with.
- Every leaving needs an arriving after it, or no journey is drawn.
- One person to a line.
- `[[The Sword]] is with [[Ann]]` makes something go wherever Ann goes, until its own next line.
- `[[Bob]] leaves [[Oakford]] with [[Ann]]` makes someone go along with her.
- Both places need a pin on the map.

## Long events and eras

```
---
type: event
kind: war
start: "[[1353-04-12]]"
end: "[[1354-01-03]]"
places: ["[[Oakford]]", "[[Elmbridge]]"]
colour: "#7fb2ff"
---
```

- `kind: era` makes it an era. An era lasts until its end or until the next one begins.
- Without an `end`, it is still going on.
- One that starts and ends on the same day isn't drawn. That is a line in a day's note.

## Places

- **What a place lies in** comes from its folder. Whatever is in the folder `Oakford` lies in the place `Oakford`, whether that note is inside the folder or beside it.
- `location: "[[Oakford]]"` does the same without moving the note.
- A place that lies in nothing else lies in the world. The world is never named as what a place lies in, even if its folder holds them all.
- With more than one world, the main one says `main world: true`.
- **A moon** is a place of the type `moon`, which always counts. It takes `size: 160`, how wide it is, and `distance: 38000`, how far it is from the middle of the world, both in kilometres. The further away it is, the longer it takes to go round. `map` is the picture that goes round it. It shows in the sky by itself and has no pin.
- **Another world** is a place of the type `world` beside the main one. `orbits: "[[Name]]"` is the world that it, or a moon, goes round, and it takes a `distance` too. A moon without `orbits` goes round the main world. What lies in another world has its note in that world's folder.
- **A map of its own** takes `map: "[[Picture.png]]"` and `map width: 120`, in kilometres. `map shape: globe` makes it a globe, and `map regions` is a second picture with each region in its own colour.
- **Pins** aren't in the notes. They are in `Worldkeep/Pins.json`, and are put down with `put_pins` or moved by hand on the map. `x` is how far a spot is from the left of the picture, and `y` from the top, from 0 to 1.
- **Ruins** are drawn as ruins if the name has "Ruin", "Ruins" or "Husk" in it, or the text begins with "What is left of".
- **Shops, taverns, farms and temples** belong to a town by `location`, or by being in its folder.

## Characters

Only `type: character` is needed. The rest can be a heading with a list of links, or a property.

| Heading | Or property |
| --- | --- |
| `## Species` | `species` |
| `## Class` | `class` |
| `## Factions` | `factions` |
| `## Religions` | `religions` |
| `## Locations` | `locations` |
| `## Campaigns And One Shots` | `campaigns` |
| `## Played by` | `player` |

- These headings have exactly two hashes.
- The text above the first heading is what is said about them, and the first picture in it is their portrait.
- `colour` and `secondary colour` are for the map, as `"#7166cb"`.
- `## Tokens` holds their tokens, and `## Character Sheet` holds files or web links.
- Someone whose `player` is only `NPC` or `DM` doesn't count as played.

## Items, factions and lore

- `kind` is the sort of thing it is, such as `sword` or `army`.
- The first picture on a line of its own is the note's picture.
- Items and lore can have `owners`, `places`, `campaigns` and `factions`.
- An item can have `colour`, `secondary colour` and `## Tokens`, as characters do.
- A faction can have `part of: "[[A bigger faction]]"`, `places`, `start` and `end`. Its folder works too, as it does for places.

## Campaigns, sessions and players

- **A campaign** has `## Player Characters`, `## Prominent NPCs` and `## Players`, each with links under it.
- **A session** needs `type: session` and `session: 4`, its number. It also has `date: 2026-12-29`, with real-world dates, `campaign`, `title` and `characters`.
- A session's story goes under `## What happened`. Its `## Who played` and `## XP` tables are best left to the plugin.
- **A player** has `## Campaigns` and `## One Shots`. Each line is a link to the campaign, with links to their characters after it or on indented lines below.

## Things that trip people up

- **Two notes with the same name.** A plain link leads to the one nearest the top of the vault. Link to the other by its whole path.
- **Commas in names.** In a list on one line, a comma splits the name in two. Put each on a line of its own, as Obsidian does.
- **Renaming outside Obsidian.** Pins and links only follow a note that is renamed inside Obsidian.
- **A type removed from the place settings.** Notes of that type stop being places.
- **Stat blocks** are laid out by the plugin, and are best changed there or with `add_stat_block`.

## Maps and calendars in any page

````
```world-map
Oakford
```
````

- The name is that of a place with a `map` in its properties. It can also be a link, such as `[[Oakford]]`.
- With no name in it, it shows the whole world.
- A block called `world-calendar`, with nothing in it, shows the calendars.
- The same map can go in as many pages as you like. If its place gets a new name, the blocks follow.
- A place with a `map` shows it at the top of its own page without a block, unless that map is on the page already.
- After **Get the website ready**, publish the files it names, and the website shows the same.
