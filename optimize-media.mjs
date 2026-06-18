import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);

const options = {
  dir: "public",
  audioQuality: "4",
  imageQuality: "75",
  keepSource: false,
  replaceEvenIfLarger: false,
};

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--dir") {
    options.dir = args[i + 1];
    i += 1;
  } else if (arg === "--audio-quality") {
    options.audioQuality = args[i + 1];
    i += 1;
  } else if (arg === "--image-quality") {
    options.imageQuality = args[i + 1];
    i += 1;
  } else if (arg === "--keep-source") {
    options.keepSource = true;
  } else if (arg === "--replace-even-if-larger") {
    options.replaceEvenIfLarger = true;
  } else if (arg === "--help" || arg === "-h") {
    printHelp();
    process.exit(0);
  }
}

function printHelp() {
  console.log(`Usage: node scripts/optimize-media.mjs [options]

Options:
  --dir <path>                 Directory to scan recursively (default: public)
  --audio-quality <0-9>        MP3 quality for ffmpeg -q:a (default: 4, lower is better)
  --image-quality <0-100>      WebP quality for ffmpeg -quality (default: 75)
  --keep-source                Keep original files after successful conversion
  --replace-even-if-larger     Replace source even when converted file is larger
  -h, --help                   Show this help message
`);
}

async function collectFiles(rootDir) {
  const files = [];
  const stack = [rootDir];

  while (stack.length > 0) {
    const current = stack.pop();
    const entries = await fs.readdir(current, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = -1;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

async function fileSize(filePath) {
  const stats = await fs.stat(filePath);
  return stats.size;
}

function convertAudio(inputPath, outputPath, audioQuality) {
  execFileSync("ffmpeg", [
    "-y",
    "-i",
    inputPath,
    "-vn",
    "-acodec",
    "libmp3lame",
    "-q:a",
    audioQuality,
    outputPath,
  ], { stdio: "ignore" });
}

function convertImage(inputPath, outputPath, imageQuality) {
  execFileSync("cwebp", [
    "-quiet",
    "-q",
    imageQuality,
    inputPath,
    "-o",
    outputPath,
  ], { stdio: "ignore" });
}

async function run() {
  const rootDir = path.resolve(process.cwd(), options.dir);
  const sourceExtensions = new Set([".wav", ".png", ".jpg", ".jpeg"]);

  let files;
  try {
    files = await collectFiles(rootDir);
  } catch (error) {
    console.error(`Cannot read directory: ${rootDir}`);
    console.error(error.message);
    process.exit(1);
  }

  const targets = files.filter((file) =>
    sourceExtensions.has(path.extname(file).toLowerCase()),
  );

  if (targets.length === 0) {
    console.log(`No supported media files found in ${rootDir}`);
    return;
  }

  const report = {
    totalCandidates: targets.length,
    converted: 0,
    skipped: 0,
    failed: 0,
    sourceBytesConverted: 0,
    outputBytesConverted: 0,
    totalSavedBytes: 0,
  };

  console.log(`Found ${targets.length} files to evaluate in ${rootDir}\n`);

  for (const sourcePath of targets) {
    const ext = path.extname(sourcePath).toLowerCase();
    const outputExt = ext === ".wav" ? ".mp3" : ".webp";
    const outputPath = sourcePath.slice(0, -ext.length) + outputExt;

    try {
      const sourceBytes = await fileSize(sourcePath);

      if (ext === ".wav") {
        convertAudio(sourcePath, outputPath, options.audioQuality);
      } else {
        convertImage(sourcePath, outputPath, options.imageQuality);
      }

      const outputBytes = await fileSize(outputPath);
      const savedBytes = sourceBytes - outputBytes;

      const shouldReplace =
        options.replaceEvenIfLarger || savedBytes >= 0 || options.keepSource;

      if (!shouldReplace) {
        await fs.unlink(outputPath);
        report.skipped += 1;
        console.log(
          `SKIP ${path.relative(process.cwd(), sourcePath)} (converted file is larger by ${formatBytes(Math.abs(savedBytes))})`,
        );
        continue;
      }

      if (!options.keepSource) {
        await fs.unlink(sourcePath);
      }

      report.converted += 1;
      report.sourceBytesConverted += sourceBytes;
      report.outputBytesConverted += outputBytes;
      report.totalSavedBytes += savedBytes;

      const deltaLabel =
        savedBytes >= 0
          ? `saved ${formatBytes(savedBytes)}`
          : `increased by ${formatBytes(Math.abs(savedBytes))}`;
      console.log(`DONE ${path.relative(process.cwd(), sourcePath)} -> ${path.relative(process.cwd(), outputPath)} (${deltaLabel})`);
    } catch (error) {
      report.failed += 1;
      console.log(`FAIL ${path.relative(process.cwd(), sourcePath)} (${error.message})`);
    }
  }

  const percentSaved =
    report.sourceBytesConverted > 0
      ? ((report.totalSavedBytes / report.sourceBytesConverted) * 100).toFixed(2)
      : "0.00";

  console.log("\n--- Optimization Report ---");
  console.log(`Candidates: ${report.totalCandidates}`);
  console.log(`Converted: ${report.converted}`);
  console.log(`Skipped:   ${report.skipped}`);
  console.log(`Failed:    ${report.failed}`);
  console.log(`Before:    ${formatBytes(report.sourceBytesConverted)}`);
  console.log(`After:     ${formatBytes(report.outputBytesConverted)}`);
  console.log(`Saved:     ${formatBytes(report.totalSavedBytes)} (${percentSaved}%)`);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
