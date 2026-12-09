# Easter eggs

Easter eggs, built and planned. The planned ones are listed in the README's remaining work.

## Zhongli, Mona, Kaveh, Dori and Childe on the coin flip (built)

On 4 flips in 10, while the Mora coin spins, a chibi emote of Zhongli (two of them), Mona, Kaveh, Dori or Childe pops up beside the coin and they say a line about Mora. Each of the six is as likely, so each shows on about 1 flip in 15 (6.7%), and Zhongli on about 1 in 7 (13%). The emote bounces in like a sticker landing, stays for the line, and shrinks away; then the coin lands. The coin spins longer on that flip (more turns at the same speed): it lands about 3.9 s in for Zhongli's Mora line, 4.5 s for his tab line, 4.8 s for Mona, 3.5 s for Dori and 2.8 s for Childe. Kaveh's is short enough that the coin lands when it would without an egg (2.1 s). Each emote goes about 0.3 s after its line ends. Nothing is blocked.

- **Zhongli:** "Do you have any Mora on you?", from the Archon Quest "Three Poignant Perfumes" (the clip opens with "Now that's settled, a question... Ahem.", so it plays from 5.6 s). His emote is the official "It's a shame that I forgot..." sticker, without its lettering.
- **Zhongli, again:** "Just put it on Wangsheng Funeral Parlor's tab.", from the event quest "Surrounded by the Aroma of Tea" (the clip is "Ah yes, the bill... Just put it on Wangsheng Funeral Parlor's tab, as usual.", so it plays from 3.45 s, just before "Just", to 7.15 s, after "tab"). It's an event quest, not the Archon Quest the first line is from. His emote (with Hu Tao and a gift box), one of the game's own, was supplied by the user.
- **Mona:** "R—Rent?", a quarter-second pause, then "I... I mean...", from her Story Quest "A Bewildering Fate", when Goth offers to rent her the house. The user asked for her "Rent? Oh! I, um..." from the Commission "Owe Mora, Pay Mora", but Commissions aren't voiced; this is the voiced scene closest to it. Her emote (face-down by a dropped Mora coin), one of the game's own, was supplied by the user, its white background removed.
- **Kaveh:** "One Mora", cut from his "1 million Mora for a card!?" in the event quest "The Arc of Intellect": "million" is taken out and it ends after "Mora", so he's shocked at one Mora and nothing else. Edited, so bundled, not streamed (see `docs/ASSET_SOURCES.md`). Tried first: "Living with debt is miserable." (the end of his warning about spending your savings on hobbies, in the same quest) with a glum emote beside a blank signboard, then "One Mora for a card!?". His emote (shocked, hands up, with a "!"), one of the game's own, was supplied by the user.
- **Dori:** "Help! I'm being robbed!", one of her low HP lines in combat. Her emote (crying while a winged Mora coin flies off), one of the game's own, was supplied by the user. Also offered: "My Mora is mine, and your Mora is mine too!", "I'm losing Mora here...", and "♪ I love Mora, and Mora loves me! ♪".
- **Childe:** "Oh, by the way, take this money.", cut from his "Oh, by the way, take this bag of money." in the Archon Quest "Downtown", where he funds the shopping for Zhongli. Edited, so bundled, not streamed. His emote (a grin and a thumbs-up), one of the game's own, was supplied by the user. Also offered: "When getting others to pay for him, he neither looks at the price tag nor his wallet." and "Or perhaps you could say that he cannot imagine himself lacking money.", from the same scene.
- **The lines** are English for any voice language for now. They follow Voice lines on/off and volume; with voice off the emote still shows.
- **The emotes** have a thin white sticker border, so dark lettering and outlines read on the dark screen, and appear at one of six spots round the coin, picked each time.
- **Online:** the host rolls it with the flip, and which character, and every screen that sees the coin spin plays it and spins the coin longer, so they all land together.
- **Settings:** `PRESENTATION.easterEggs.coinFlip` (odds, timing, each character's lines, where each starts and stops, and how long the emote stays). A new character is an entry there plus its emote in `src/components/CoinFlipEgg.tsx`. In development, open the app with `?egg` in the address to see one on every flip, or `?egg=zhongli`, `?egg=zhongliTab`, `?egg=mona`, `?egg=kaveh`, `?egg=dori` or `?egg=childe` for that one.
- **Credits:** where each emote is from is in Settings, **Credits and thanks** (`PRESENTATION.app.credits`).
- **Reduced motion:** the emote fades in and out instead of bouncing.
- **Tried and dropped:** cut-out shots of a bald-Zhongli meme clip flashing round the screen, with a "shocked" sound on each.

## Venti when time is added

When time is added to either team's clock during the draft, a Venti emote pops up and says "Ehe!".

## Istaroth during prep time

Once in a while (2 prep timers in 5), Istaroth rises up beside the clock while it runs, chin on her hands and halo bobbing, says "I had to find some way to pass the time, did I not?" and sinks away about 5 s later. The line is her answer to "Why did you bestow history upon them?" in the Archon Quest.

- **When:** somewhere between 15% and 85% of the way through the countdown. The host rolls it, and when, as the timer first starts, so every screen shows her together; pausing keeps the roll, a reset rolls again. Pausing while she's up sends her away. Someone who joins after she's gone doesn't see her.
- **Settings:** `PRESENTATION.easterEggs.prep` (chance, the stretch she can show in, her line, how long she stays). The component is `src/components/PrepEgg.tsx`. In development, `?egg` or `?egg=istaroth` in the address has her 3 s after the timer starts.
- **Reduced motion:** she fades in and out, with no rise or bob.
