# optimize-media

A Node.js script that batch-converts uncompressed media files to web-friendly formats.

- `.wav` → `.mp3` via ffmpeg
- `.png` / `.jpg` / `.jpeg` → `.webp` via cwebp

Useful as a pre-deploy step to shrink assets in your `public/` directory.

---

## Requirements

- [Node.js](https://nodejs.org/) v18+
- [ffmpeg](https://ffmpeg.org/download.html) — must be available in your PATH
- [cwebp](https://developers.google.com/speed/webp/download) — must be available in your PATH

### Install dependencies

**macOS (Homebrew)**
```bash
brew install ffmpeg webp
```

**Ubuntu/Debian**
```bash
sudo apt install ffmpeg webp
```

**Windows**

Download ffmpeg from [ffmpeg.org](https://ffmpeg.org/download.html) and cwebp from
[Google's WebP page](https://developers.google.com/speed/webp/download), then add both to your PATH.

---

## Usage

```bash
node scripts/optimize-media.mjs [options]
```

### Options

| Flag | Default | Description |
|------|---------|-------------|
| `--dir <path>` | `public` | Directory to scan recursively |
| `--audio-quality <0-9>` | `4` | MP3 quality (`-q:a` in ffmpeg, lower = better) |
| `--image-quality <0-100>` | `75` | WebP quality (`-quality` in cwebp) |
| `--keep-source` | `false` | Keep original files after conversion |
| `--replace-even-if-larger` | `false` | Replace source even if output is larger |
| `-h, --help` | | Show help |

### Examples

```bash
# Optimize everything in public/ with defaults
node scripts/optimize-media.mjs

# Target a different directory
node scripts/optimize-media.mjs --dir assets

# Higher quality images, keep originals
node scripts/optimize-media.mjs --image-quality 90 --keep-source

# Force replace even if output is larger
node scripts/optimize-media.mjs --replace-even-if-larger
```

---

## Output
