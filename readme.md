# 🍻 Clink!

A party game for a TV and a room full of phones. You put the game on the big screen, everyone scans a QR code, and you play quick minigames all night. Lose a round and you take sips. Win one and you hand them out.

No app to install. Phones join in the browser.

> Sips are just points. Drink at your own pace, or swap in water. Everyone playing should be 21+.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

1. Open **http://localhost:3000/host.html** on the computer connected to your TV.
2. Sound is on by default. Most browsers need one click on the TV page before they play it.
3. Everyone scans the QR code, or goes to `/play.html` and types the 4-letter room code.
4. Each player builds a drink character, then the host presses **Start**.

Phones need to be on the same wifi as the computer. If they can't reach it, use a tunnel (below).

### Playing over the internet

To get a public link that works on any network, run a [Cloudflare tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/) in a second terminal:

```bash
cloudflared tunnel --protocol http2 --url http://localhost:3000
```

Open the `https://….trycloudflare.com` address it prints, add `/host` to the end, and the QR code will point phones to the right place.

To use a different port, run `PORT=8080 npm start`.

## How a night works

- **Pick a length:** Quick (5 rounds), Classic (10) or Marathon (15).
- **Pick the games:** switch any of them off in the lobby's game picker.
- **Each round** is a random minigame. The winner hands out 2 sips (3 when 6 or more are playing), at most 2 to any one person.
- **Nobody takes more than that in one game,** counting sips handed out and sips taken during play. Wild cards, Long Shot Derby and All In have their own stakes and can go higher.
- **Every third round** is a wild card that shakes things up.
- **The last round** is worth double sips, and so is the game after a Double Trouble card. That doubles the limit too.
- **The podium** at the end crowns the player with the fewest sips and makes a recap card you can share.

As your sips add up, your character starts to blush, tilt their hat and sway.

## The games

| Game | What you do |
|---|---|
| **Quick Draw** | Wait for DRAW!, then tap first. Tap too early and you're out. |
| **Mash** | Tap as fast as you can for 5 seconds. |
| **Stopwatch** | Stop the clock as close to 10.00 as you dare. Go over and you bust. |
| **Bar Hop** | Tap to jump the gaps and dodge flying bottles. It keeps speeding up. Last one standing wins. |
| **Fizz Flap** | Tap to flap through the pipes. Last one standing wins. |
| **Chop Shop** | Chop the side of the log with the glowing ring. The wrong side stuns you. |
| **Rocket Racers** | Steer, hit BOOST, and be first to finish 3 laps. |
| **Sumo Coasters** | SHOVE everyone off a table that keeps shrinking. |
| **Stack Attack** | Drop plates from a swinging tray. Real physics, so wobbly towers fall. |
| **Head Count** | Count the drinks we ask for as the crowd marches past. |
| **Long Shot Derby** | Bet on a horse, then mash CHEER. Long odds let you hand out more sips. |
| **Conga Line** | Steer your growing line, and don't hit anyone or the wall. |
| **Happy Hour** | Run and jump for limes, and knock other players' limes loose. |
| **Spill Zone** | Spill your drink over the most floor in 30 seconds. |
| **Beer Pong** | Throw when the wandering crosshair is over a cup. First to sink all 6 wins. |
| **Shuffle Shot** | Slide your glass down the bar as close to the edge as you dare. |
| **Pour Decisions** | Pour right to the line while the tap sputters. |
| **Flip Cup** | Team relay. Flip when the needle is in the green. |
| **Clink!** | Feel the beat, then tap on the gold beat when it goes quiet. |
| **Darts** | Two taps per dart: one locks side to side, one locks up and down. |
| **King of the Keg** | Climb the crates and hold the keg alone for 8 seconds. |
| **Tug of War** | Teams mash PULL. Only comes up when there's an even number of players. |
| **Shot Ski** | Ski down one shared slope for 30 seconds. Hold TRICK in the air to spin, and let go before you land. |
| **Cherry Pick** | Hold ▲ and ▼ to raise and lower each end of a stirrer, and roll a cherry up the board into the glowing hole. Every other hole is a spill. Higher holes score more, and the board is slow on purpose. Most points in 90 seconds wins. |

### Casino games

| Game | What you do |
|---|---|
| **Spin City** | Roulette. Start with 20 chips and bet on red, black or green with +1, +5 and +10 over three spins. Green pays 17 to 1. |
| **Champagne Pop** | Hold to stay in as the payout climbs, and let go to cash out before the cork pops. Three bottles. |
| **All In** | One hand of Texas Hold'em. Your cards are on your phone. Check or go all in, then stay or fold. |
| **The House** | Blackjack, one against everyone (see below). |

### One against everyone

In **The House**, a random player becomes the House and everyone else plays blackjack against them. Players hit, stand or double on their phones, and their cards stay face up on the TV the whole time. Then the House sees every total and chooses when to stop. After three hands, each player who beat the House makes the House sip (at most 2, or 3 with 6 or more players), and each player the House beat takes a sip. A blackjack lets you hand out 2.

### Wild cards

| Card | What happens |
|---|---|
| **Social!** | Everyone sips. |
| **Double Trouble** | The next game is worth double. |
| **Top Dog** | Whoever is winning takes 2. |
| **House Special** | Everyone with a certain drink takes a sip. |
| **Nemesis** | Someone picks a drinking buddy. Next round, when one sips, both sip. |
| **Revenge** | Whoever has taken the most sips picks someone to take 2. |

## Host controls

**On the TV:**

| Key | Action |
|---|---|
| `P` | Pause after this round |
| `S` | Skip the current game |
| `M` | Mute or unmute (sound starts on every time the page loads) |

Click a player in the lobby twice to remove them.

**On a phone:** the first player to join is the host and gets a ⚙ button. From it they can start the night, pick the length and games, remove players, pause, skip and mute the TV, all without getting off the couch. If their phone drops off for 20 seconds, the next player takes over.

**If the TV page reloads**, the night picks up where it left off. Phones stay in the room for 90 seconds while the TV comes back.

## Project layout

```
server.js          Rooms and room codes, relaying between the TV and phones (Express + Socket.io)
public/
  index.html       Landing page
  host.html        The TV: lobby, rounds, scoring, wild cards, podium
  play.html        The phone controller
  arcade*.js       The minigames, drawn on canvas
  casino.js        The casino games and their playing cards
  avatar.js        Drink characters
  sound.js         Synthesized sound effects and music
  recap.js         Shareable end-of-night recap card
```

The tab icon is the 🍻 emoji from [Twemoji](https://github.com/jdecked/twemoji), licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Stack Attack uses [matter-js](https://brm.io/matter-js/) for physics. The server hosts the file itself, so the game doesn't need a CDN.
