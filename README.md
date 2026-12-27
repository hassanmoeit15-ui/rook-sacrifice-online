# Rook Sacrifice — Online Edition

## War update
- Lobby modes (up to 8 players with bots): War (teams), Free for all, Capture the flag, Zombie infection, King of the hill. Code is in src/arena.js.
- War against bots (main menu) works offline with no friends.
- More (src/arena2.js): Gun game, Zombie horde co-op (5 waves), Boss fight co-op, grenades (B, 2 per life), power-ups (speed, shield, double damage), kill streaks.
- Not war (src/arena3.js): Car race (3 laps, nitro = Run, yellow boost pads), Football, Hot potato bomb.
- Weapons: pistol, shotgun, rifle (hold to fire), sniper (C or the top button). New Battlefield map.
- Mic: falls back to simpler settings, can be retried from the mic button, shows the error name. Test microphone button in the Online screen.

Everything in Version 15, plus online co-op for 2 to 4 players (WebRTC through PeerJS 1.5.5, MIT, src/PEERJS-LICENSE).

**Play online:** Online → name → Create Room (share the 4-letter code) or type a code and Join → Ready → the host presses Start.

**Local network / Hotspot (no internet):** the host taps *Host local room* (app only) and friends on the same Wi-Fi or on the host's hotspot type the address shown, then *Join local room*.

- The host's device runs the monster. If the host leaves or switches to another app, the game stops for everyone.
- Connection uses the free public PeerJS server, with no guarantee. Some mobile networks block direct connections; the same Wi-Fi works best.
- Bigger map, 10 sheets, 3 locks (mate in one, memory, knight path), 2 pressure plates, then everyone runs to the exit.
- Shotgun (2 shells loaded, find more), optional friendly fire, down and revive, med kits, ping.
- Built-in voice chat (V or the MIC button): fades with distance, muffled behind walls and in lockers, echoes in open halls, breaks up near him. He hears you if you are loud.
- Character editor, new monster, random jump scares (Settings: Off / Normal / A lot), 3 game music tracks.
- PC keys: Space or click = fire, R = reload, E = use (hold to revive), F = light, G = ping, H = heal, Esc = menu.

## Party update

- Dead friends can be woken (hold use for 5s); while down or dead you watch living friends (Q or WATCH).
- 8 maps, chosen before a new game or by the host in the lobby.
- Silly skins: face, top, bottom, new eyes, hats and mouths, plus a random button.
- Batteries, shells and med kits come back when they run out.
- More jump scares and an Insane setting. Code is in src/party.js.
- Dances, noises and banana peels; ghost "boo" and warnings; water gun, slipper and pie (src/fun.js).
- Coins on the floor and a skin shop; hide-and-seek mode (one player is the monster, 3 minutes).
- Extra PC keys: C weapon, B banana, T dance, Y noise, Z boo, X warn, Q watch.

---

# Rook Sacrifice: Midnight Stream

A first-person 3D horror game for PC and mobile browsers. Open `index.html` to play (works offline).

## Main idea
A chess streamer lost a game to an opponent with no name and became **The Caster**.
Collect 6 cursed score sheets and escape. **Sacrifice a rook** to lure him away.

## Controls
PC: WASD, mouse, Shift run, E use/hide, R or click rook, F light, P/Esc pause.
Mobile: left stick, drag to look, on-screen buttons. Use landscape.

## Continue the project
- `src/game.js`: all game logic (maze, monster AI, audio, controls, menus)
- `src/index.template.html`: menus, HUD, styles
- Rebuild after editing: `python3 src/build.py`
- Uses three.js (MIT license, see src/THREE-LICENSE)

## Ideas for next versions
Multiple floors, chess puzzles to unlock doors, save checkpoints, a second monster,
3D models and recorded sounds, Android APK packaging.

## Version 3
Batteries, blackouts, floor score sheets, 3D exit door, new monster and sounds, harder AI, horror UI.

## Version 4
Smarter AI (intercept, search, hearing), rook and lockers fail if he has seen you, hold breath (Space / BREATH), textured studio with posters, blood writing, cobwebs, stream desks, end-of-game review.

## Version 5
- Three floors (Studio, Tournament Hall, Basement Board), each with its own rule
- Mate-in-one lock on every exit (the game keeps running)
- Sacrifices: rook, knight, bishop, queen (keys 1-4 or Q; SWAP on mobile)
- The Caster learns your locker habits and tires of repeated lures
- Daily Maze (same layout for everyone each UTC day, times saved locally, no online leaderboard)
- Continue from the floor you reached

## Version 6
Fake score sheets (red ??) that scream and alert him, and one story tape per floor (text in src/game.js, TAPES).

## Version 7
Six-step tutorial on first New Game (also in the menu; skip from pause).

## Version 8
The Caster crawls when chasing, grows extra arms from floor 2, trails smoke, laughs. APK and Windows builds: see GITHUB-STEPS.md.

## Version 9
New touch buttons and menus that fit phone screens, more settings, calmer effects by default, brighter view, trophies, exit arrow, tutorial and web-feel fixes.

## Version 10
Detailed jointed monster, new lockers and doors, synthesized sounds, music and tape voices (tools/make_audio.py), opening and ending scenes, English and Arabic.

## Version 11
Chairs, desks, lockers and the exit door are solid.

## Version 12
One-tap mute (button, menus, M key) and movable touch buttons (Settings > Move Buttons).

## Version 13
Mid-floor autosave, map item (N / MAP), 45 mate-in-one puzzles, stalking pawn on floor 3, Survival mode, piece skins, chess against The Caster (src/engine.js).

## Version 14
Original hand-drawn SVG chess pieces, so white and black are distinct on every phone.

## Version 15
Boards are painted on canvas and the page opts out of browser dark mode, so colors stay correct on Samsung Internet.

## Phone fixes
Only the buttons each mode needs, sized for small screens. Hotspot voice goes through the host phone.

Online over mobile data may need a TURN server: create a free account (for example expressturn.com), then in Online > Internet setup (TURN) enter server:port, username and password on BOTH phones, press Save and test, then Create Room / Join.
