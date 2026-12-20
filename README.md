# Siren

A player for music you already have, as a web app and an Android app.

## Storage

Siren plays songs from where they are stored. It keeps only a small record per song and one
512px cover per album.

| Where it runs | How songs are added | Copied? |
| --- | --- | --- |
| Android app | Finds the music on the phone | No |
| Chrome or Edge on a computer | Choose a music folder | No |
| Other browsers | Choose files or a folder | Yes, the browser allows nothing else |

Scanning again never adds a song twice. If Siren holds a copy of a song and a scan finds the
original, Siren compares the two, switches to the original and deletes the copy. Settings shows how
much space is in use.

## Run

```
npm install
npm run dev
```

`npm test` runs the tests and `npm run check` checks types. `npm run build` followed by `npm start`
serves the production build.

For Android, run `npm run android` and open `android/` in Android Studio.

## Assistant

Type a request such as "play something" in the library search box. Common phrases are understood
without a server. Copy `.env.example` to `.env` and set a provider key for free-form requests.

## Layout

```
src/library/     scanning, importing, storage and queries
src/player/      playback and the queue
src/assistant/   requests typed or spoken to Siren
src/components/  shared interface pieces
src/screens/     the four tabs
server/          assistant API, used by server.ts and by Vite in development
android/         Android project, with MusicLibraryPlugin for finding songs
```
