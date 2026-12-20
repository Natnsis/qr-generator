# QR generator

A canvas for designing QR codes. No account, no server: everything happens in the browser.

- **Content:** link, text, Wi-Fi, contact, email, call, SMS, WhatsApp, event, location, crypto
- **Look:** templates, colour themes, module and corner shapes, outlines (circle, heart, shield and more), frames
- **Pictures:** upload, paste, drop or photograph an image, then drag and resize it on the code; background images too
- **Always scannable:** each change is read back by a real decoder, and "Fix it" repairs designs that fail
- **Output:** PNG, SVG, JPG, WebP, PDF, clipboard, ZIP batches, editable links

## Develop

```sh
npm install
npm run dev
npm run test:unit   # renders every template in every theme and decodes it
```

`npm run build` writes a static site to `build/`. `npm run deploy` builds it and publishes it to
[qr.nasi.work](https://qr.nasi.work) on Cloudflare, using `wrangler.jsonc`.

## Where things are

| Path                       | What it does                                               |
| -------------------------- | ---------------------------------------------------------- |
| `src/lib/qr/design.ts`     | The design format. Colours like `@ink` link to the palette |
| `src/lib/qr/render.ts`     | Turns content and a design into one SVG                    |
| `src/lib/qr/presets.ts`    | Templates and themes; add new ones here                    |
| `src/lib/qr/silhouette.ts` | Outline shapes                                             |
| `src/lib/qr/repair.ts`     | The steps behind "Fix it"                                  |
| `src/lib/editor.svelte.ts` | App state, undo, autosave                                  |
| `src/lib/panels`           | One component per tool                                     |
