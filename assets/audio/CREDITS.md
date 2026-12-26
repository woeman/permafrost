# Music and sound

Original music for Permafrost, made in [Cadence](https://github.com/woeman/cadence). The song files and the scripts that write and mix them are in that repository, in `songs/soundtracks/permafrost/`. The music isn't covered by any open licence.

| File in `music/` | Meter | Where it plays |
|---|---|---|
| `the-low-pass.mp3` | 4/4 | The sleigh run |
| `six-dogs-one-road.mp3` | 7/8 | The sleigh run |
| `slipstream.mp3` | 4/4, drum and bass | The sleigh run at night, and above the clouds |
| `kettle-lake.mp3` | 5/4 | On foot, on skis and by your fire |
| `paper-snow.mp3` | 9/8, with flute | On foot and on skis by day |
| `the-harp-under-the-ice.mp3` | 6/4, harp | On foot, on skis and at home after dark |
| `every-lamp-you-light.mp3` | 4/4 | At home after dark |
| `last-of-the-light.mp3` | 3/4 | As the light goes |
| `eleven-below.mp3` | 11/8 | Storms |
| `above-the-weather.mp3` | 7/4 | Above the clouds |
| `the-good-chairs.mp3` | 4/4 | Inside the bunkers |
| `tea-at-the-window.mp3` | 5/4 | The hall |

They're MP3s at 128 kbps, about -18 LUFS, and each plays once to its own ending. `game/js/score.js` decides which one plays when.

## Sound effects

The files in `sfx/` are made from scratch in code (filtered noise and simple tones), with no recordings in them: `make_sfx.py` in the same Cadence folder. `game/js/sfx.js` plays them.

| File | Sound |
|---|---|
| `huskies-run` | Six dogs running: paws in snow, breath and harness bells |
| `runners` | Sleigh runners and skis on snow |
| `step-1` to `step-5` | Boots in cold snow |
| `snow-spray-1` to `snow-spray-3` | Landings and hard turns |
| `fly-wind`, `valley-air` | Wind while flying, and the open valley |
| `magic-lift`, `magic-clouds`, `magic-land`, `magic-find` | Leaving the ground, breaking out above the clouds, coming back, finding something |
| `howl-far` | A dog a long way off, some nights |

## Sampled instruments

The synths are played by code. The other instruments come from these free libraries, trimmed, level-matched and saved as MP3 by Cadence:

- Rhodes: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeffrey Learman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Wurlitzer: [Greg Sullivan's E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos), mapped by kinwie, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Hushed grand piano: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Bell tine piano, nylon guitar, celesta, choir, soft strings, kalimba and some percussion: GeneralUser GS by S. Christian Collins, free to use.
- Drums, vibraphone, harp, flute, clarinet, archtop guitar, strings and hand percussion: Karoryfer Lecolds, Versilian Studios (VCSL, VSCO 2, Virtuosity Drums) and Cabelin_Brabo (a teacup), all CC0.
