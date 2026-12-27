# Assets and sound

## One asset in two scenes

[`AssetId.make`](/en/sdk/api/std/game/asset/#item-AssetId.make) accepts a normalized relative path. Absolute paths and `..` traversal are rejected. Set limits before decoding and pass the same policy to the loader and the cache.

<<< @/../examples/game-assets-test.te{te}

The editor and the scene hold separate references to one record. `release` drops a reference and `evictUnused` removes unreferenced records. Clearing the entire cache with active references returns an error. Release all handles before clearing it to reopen a level.

## Send PCM to a device

[`AudioDevice`](/en/sdk/api/std/game/audio/) defaults to 48,000 frames per second, two channels and signed 16-bit little-endian samples. A frame occupies four bytes. A 10 ms block needs 480 frames, or 1,920 bytes.

<<< @/../examples/providers/game-audio-test.te{te}

- `queue` checks alignment and limits. A three-byte block is rejected in full. On success you get the total pending byte count.
- `pump` submits the staged data to SDL. An empty Teyra queue does not imply that playback has finished.
- `resume` unpauses the device. The test uses SDL’s dummy audio driver and one silent frame.

For a short effect in a raylib window, load a WAV with [`RaylibSound.load`](/en/sdk/api/std/game/raylib/#item-RaylibSound.load). Close the effects before their audio device.
