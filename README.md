<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/white.png">
    <img src="logo/black.png" alt="The Worldkeep logo: a castle growing out of a globe" width="200">
  </picture>
</p>

## Worldkeep

Build your fantasy world in Obsidian, and see it come alive. Worldkeep turns your notes into a globe you can spin, a timeline you can play, and pages for everyone and everything in your world.

Everything you make is an ordinary note in your own vault. If you ever stop using Worldkeep, your world is still there to read.

<p align="center">
  <img src="pictures/globe.gif" alt="A world as a globe in Worldkeep. Day and night sweep across it and its moon goes round while the days tick by." width="720">
</p>

### Why I made it

Hi, I'm Timothy. I'm a hobbyist developer and I love D&D. I built Worldkeep just for me, to keep track of my own world. Then I thought other people might like it too, so here it is.

It's a hobby project, made in my spare time, so you may find a rough edge here and there. If you do, tell me. I'd love to hear what you build with it.

Know someone who'd like it? Send them to [worldkeepapp.com](https://worldkeepapp.com).

Worldkeep is free. If you'd like to say thanks, you can [buy me a coffee on Ko-fi](https://ko-fi.com/timothydowns).

### What you can do

- **World.** Put your places on a globe or a flat map. Upload a map or draw one, then add pins, roads, rivers, moons and even other worlds.
- **Calendars.** Make up your own months and years, and see your history on a timeline. Press play and watch your characters travel across the map as the days go by.
- **Characters.** Give everyone a portrait, tokens, a character sheet, and a life with a beginning and an end.
- **Factions, items and lore.** Keep track of guilds and gods, magic swords and who carries them, and the myths behind it all.
- **Places.** Give any place a map of its own. Roll up shops, taverns, farms and temples when your players walk somewhere you didn't expect.
- **Campaigns and sessions.** Write down what happened, who played and the XP they earned, with graphs of it all.
- **Beasts and goals.** Make stat blocks and tokens for your monsters.

Don't need all of it? Turn off what you don't use in the settings. Your notes stay as they are.

<p align="center">
  <img src="pictures/travels.gif" alt="Characters travelling across a map in Worldkeep, leaving coloured trails, as the days play on the timeline." width="720">
</p>

<p align="center">
  <img src="pictures/calendars.png" alt="A timeline of thousands of years in Worldkeep, with events above the line and coloured bars for the ages below it." width="720">
  <br><em>Your whole history on one line, across more than one calendar.</em>
</p>

<p align="center">
  <img src="pictures/character.png" alt="Editing a character in Worldkeep: a portrait, a description, and their species, religion, birthday, factions and places." width="720">
  <br><em>Every character has a page of their own, and you only fill in what you need.</em>
</p>

<p align="center">
  <img src="pictures/statistics.png" alt="A bar chart in Worldkeep of the XP each character earned, coloured by year." width="720">
  <br><em>The XP everyone has earned, year by year.</em>
</p>

### Install it

Worldkeep isn't in Obsidian's list of community plugins yet, so for now it goes in by hand:

1. [Download Worldkeep](https://github.com/timothystevendowns/obsidian-worldkeep/releases/latest/download/worldkeep.zip) and unzip it. You get a folder called `worldkeep`.
2. In Obsidian, go to **Settings → Community plugins**. Turn community plugins on if they're off, then click the little folder next to **Installed plugins**. Move the `worldkeep` folder in there.
3. Restart Obsidian, go back to **Community plugins** and turn on Worldkeep.

To update it later, do the same again and replace the folder's three files.

Worldkeep is used on a Mac with a recent version of Obsidian. It hasn't been tried much on Windows, Linux or phones yet.

### Start your world

1. Click the globe in the strip on the left to open **World**.
2. Open the settings at the top right. Name your world, choose a globe or a flat map, and give it a map.
3. Press **+** and choose **New pin** to put your first place on it.
4. Open **Calendars** and press **+** to add a day or an event.
5. Add a character, write down where they go, and press play.

**Already have a vault full of notes?** Keep your folders and names as they are. Worldkeep only looks at a note's `type`, so add one to each note you want in your world:

```
---
type: character
---
```

It can be `character`, `item`, `faction`, `lore`, `day`, `event`, `campaign`, `session`, or a kind of place such as `city` or `forest`. Notes without a type are left alone.

### Share it

With Obsidian Publish, your maps and timeline can go on your website too. Run **Get the website ready** from the command palette, then publish the files it names.

### Use it with your own AI, if you like

There is no AI inside Worldkeep. But you can connect your own, such as Claude or ChatGPT, and ask it to add places, characters and journeys for you. Go to Worldkeep's settings and look for **Connect Worldkeep to AI**. Leave it alone and nothing is connected.

### Your privacy

- Worldkeep has no account, no ads and no tracking, and sends your notes nowhere.
- It only opens other websites when you click a link, such as the one to Inkarnate.
- If you connect an AI, whatever it reads in your vault goes to the company that runs it. It can also bring in pictures from your computer when you ask it to.
- The ChatGPT button looks for Node.js on your computer, and puts a few files in your home folder, outside your vault, so that ChatGPT can find Worldkeep. Nothing happens there unless you click it.

### Something not right?

[Tell me what happened](https://github.com/timothystevendowns/obsidian-worldkeep/issues), with what you did and what you expected.

Want to look under the bonnet? See [the notes for developers](DEVELOPMENT.md). Whose work is in Worldkeep besides mine is in [the credits](CREDITS.md).

Worldkeep is free to use, change and share, under the [MIT licence](LICENSE).
