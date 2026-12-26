# Music and sound

Original music for Permafrost, made in [Cadence](https://github.com/woeman/cadence). The song files and the scripts that write and mix them are in that repository, in `songs/soundtracks/permafrost/`. The music isn't covered by any open licence.

| File in `music/` | Meter | Where it plays |
|---|---|---|
| `the-low-pass.mp3` | 4/4 | The sleigh run |
| `kettle-lake.mp3` | 5/4 | On foot, on skis and by your fire |
| `above-the-weather.mp3` | 7/4 | Above the clouds |

They're MP3s at 128 kbps, about -18 LUFS, and each plays once to its own ending. `game/js/score.js` decides which one plays when.

## Sampled instruments

The synths are played by code. The other instruments come from these free libraries, trimmed, level-matched and saved as MP3 by Cadence:

- Rhodes: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeffrey Learman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Wurlitzer: [Greg Sullivan's E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos), mapped by kinwie, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Bell tine piano, fretless bass, kalimba and some percussion: GeneralUser GS by S. Christian Collins, free to use.
- Basses, drums, vibraphone, harp, strings and hand percussion: Karoryfer Lecolds, Versilian Studios (VCSL, VSCO 2, Virtuosity Drums) and Cabelin_Brabo (a teacup), all CC0.
