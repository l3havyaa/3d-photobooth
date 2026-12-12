# Adding a print design

The booth's screen renders each design inside a sandboxed `<iframe>`. Before rendering, it:

1. fills in the guest's photos,
2. stamps today's date, and
3. removes the design's own image filters, so the booth's filter decides the final look.

There are two kinds of design.

---

## 1. Image frame (the quickest)

Use this when the design is a finished image with empty photo areas, like the "copy the pose" strips.

1. Put the image in `public/assets/prints/strips/`. Use JPG and keep the file under about 500 KB.
2. Measure each photo area in image pixels as `[x1, y1, x2, y2]`.
3. Register it in `src/screen/templates.js` under `strips`:

```js
pose('my-frame', 'My Frame', 'my-frame.jpg', [1200, 2133], [
  [36, 0, 583, 394],
  [36, 408, 583, 1059],
]),
```

An empty slot shows the original artwork underneath.

---

## 2. HTML design

Use this when the design has live text, such as dates, fitted headlines, barcodes or a QR code.

### Skeleton

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="stylesheet" href="../_shared/print.css" />
  <style>
    /* design-specific styles */
  </style>
</head>
<body>
  <div class="page">
    <h1><span data-fit>THE DAILY SNAP</span></h1>
    <div class="slot" data-slot="0" data-label="Main photo"></div>
    <p class="date">12 DECEMBER 2026</p>
    <svg data-barcode="0012345"></svg>
    <div class="qr" data-qr></div>
  </div>

  <script>const PHOTOS = [""];</script>
  <script src="../_shared/print.js"></script>
</body>
</html>
```

### What the shared runtime gives you

The runtime lives in `public/assets/prints/_shared/`.

| Markup                                   | Behaviour                                                     |
| ---------------------------------------- | ------------------------------------------------------------- |
| `<div class="slot" data-slot="N">`       | Photo N from `PHOTOS`. Clicking it opens a local image preview. |
| `<span data-fit>`                        | The text scales to fill its column exactly.                   |
| `<svg data-barcode="…" [data-vertical]>` | Draws a barcode.                                              |
| `<div class="qr" data-qr>`               | A QR code linking to the project repository.                  |

Rules:

- `const PHOTOS` must be declared **before** `print.js` loads.
- Put any design-specific script **after** `print.js`.

### Register it

Add an entry in `src/screen/templates.js`:

```js
{
  id: 'daily-snap',
  name: 'The Daily Snap',
  file: N + '25-the-daily-snap.html',
  slots: 1,
  filter: 'bw',                       // color | bw | sepia | film | grain
  dates: [
    [/\d{1,2} [A-Z]+ 20\d\d/, (p) => `${p.d} ${p.month.toUpperCase()} ${p.y}`],
  ],
},
```

`dates` is a list of `[regex, (parts) => string]` pairs, applied to the raw HTML. The `parts` object has:

- `d`, `dd`: day of the month, unpadded and zero-padded
- `mm`: month number, zero-padded
- `y`: year
- `day`: weekday name
- `month`, `mon`: full and short month name
- `ord`: ordinal suffix (`st`, `nd`, `rd`, `th`)
- `time`

### Preview it

Open the HTML file directly from the Vite dev server, e.g. `http://localhost:5173/assets/prints/newspaper/25-the-daily-snap.html`. Click the slots to try your own photos.
