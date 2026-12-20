# Prince of Persia Classic – Fan Made Android Remaster

An unofficial Android compatibility project for Prince of Persia Classic. The
1.4 test build runs the original 32-bit game logic through a JavaScript ARM
interpreter, draws through WebGL and handles touch, sound and saves in a
WebView. A completed build installs as one offline APK.

**This repository contains the runtime, packaging tools and tests.** Building
requires the project's existing 1.3 test APK on your own machine. It supplies
the Android shell, prepared game code, assets and bundled dependencies. The
original retail APK and OBB alone cannot be used with this build script.
No game files, installable APKs or signing keys are distributed here.

## What changed in 1.4

The first guard near the two falling tiles in Level 2 triggered a long scan
of the floor between the prince and the guard. On every step, the interpreter
checked floor geometry, loose tiles and blades.

The [combat hook](runtime/platform.js) keeps the first and last sample in
each tile column and screen. It limits the distance between intermediate
points to 32 pixels, below the narrowest blade width of 38.4 pixels in the
supported layout. The game still performs collision checks on the current
geometry. Other map layouts retain the original one-pixel step.

In a scripted replay, the 34 consecutive slow frames averaged about 267,000
emulated instructions each, down from 3.29 million. This measures interpreter
work. Actual frame times depend on the device and WebView.

## Run the standalone tests

With Node.js 20 or newer, run the following from the repository root.
These checks use synthetic coordinates and need no APK or installed packages.

```sh
npm test
```

## Build locally

1. Install Python 3.11 or newer and the OpenSSL command-line tools.
2. Place your own matching 1.3 build at `input/PoP-Classic-1.3-test.apk`.
   [The project settings](tools/project.py) pin the expected SHA-256 digest
   because the runtime depends on specific game addresses.
3. From an activated Python virtual environment, run the following commands.

```sh
python3 -m pip install -r requirements.txt
python3 tools/build.py
python3 tools/verify.py
```

The build writes `out/PoP-Classic-1.4-test.apk`. Verification checks both
APK signatures, ZIP alignment, the Android manifest, the DEX class name and
the contents of the packaged runtime.

The app appears as **PoP Classic 1.4** and uses `local.persia.popfast`.
It can coexist with 1.3 and starts with its own Level 1 save.

### Signing

By default, the builder creates a development identity under
`~/.pop-classic/development/` and reuses it on later builds. To use an existing
RSA signing identity, set `POP_KEYSTORE` to the path of a PKCS#12 file outside
the checkout. The builder prompts for its password. Android updates require
the same package and signing identity as the installed copy. Keep the key
and its backup private.

## Run gameplay comparisons

After building, install the canvas dependency and run the local replay suite.

```sh
npm install
python3 tests/regression.py
python3 tests/regression.py --all --jobs 2
```

The default run covers Level 2, uneven frame timing and a fresh Level 1
start. The full run compares 10,822 frames from the openings of all 14
levels and performs 1,797 collision comparisons, including probes near
42 enemy markers. The replays cover selected routes and encounters.

The runner uses the scripts in the two local APKs and records positions,
animation states, sound requests, rendering calls and interpreter work. It
stubs device graphics and audio. For a device check, approach the first
guard in Level 2 across both loose tiles and try fighting, backing away and
approaching again.

## Source layout

| Path | Purpose |
| --- | --- |
| [runtime/cpu.js](runtime/cpu.js) | ARM and Thumb execution, registers and hooks |
| [runtime/platform.js](runtime/platform.js) | Platform services, memory, saves and combat optimization |
| [runtime/ports.js](runtime/ports.js) | Native data and image helpers |
| [runtime/gl.js](runtime/gl.js) | Graphics translation to WebGL |
| [runtime/play.js](runtime/play.js) | Frame scheduling, touch, audio and video |
| [runtime/index.html](runtime/index.html) | WebView entry point |
| [tools](tools) | Local packaging, signing and verification |
| [tests](tests) | Standalone checks and headless replays |

This fan project is unaffiliated with Ubisoft. The original game and its
assets belong to their respective rights holders.
