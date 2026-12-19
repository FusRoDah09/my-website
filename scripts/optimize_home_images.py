"""Generate homepage media; pass --ffmpeg /path/to/ffmpeg for the video banner."""

import argparse
import io
import subprocess
from pathlib import Path

from PIL import Image, ImageSequence


ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "src" / "images"


def optimize(source, destination, width, quality):
    with Image.open(source) as image:
        frames, durations = [], []
        height = round(image.height * width / image.width)
        for frame in ImageSequence.Iterator(image):
            frame.load()
            durations.append(frame.info.get("duration", 100))
            frames.append(frame.convert("RGBA").resize((width, height), Image.Resampling.LANCZOS))

        frames[0].save(
            destination,
            format="WEBP",
            save_all=len(frames) > 1,
            append_images=frames[1:],
            duration=durations,
            loop=image.info.get("loop", 0),
            quality=quality,
            method=6,
            minimize_size=True,
        )
    print(f"{Path(destination).name}: {Path(destination).stat().st_size:,} bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", help="Optional FFmpeg executable to generate the video banner")
    parser.add_argument("--banner-source", type=Path, help="Original video for the high-quality full-width banner")
    args = parser.parse_args()
    if args.banner_source:
        if not args.ffmpeg:
            parser.error("--banner-source requires --ffmpeg")
        source = args.banner_source.resolve(strict=True)
        base = [args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(source)]
        scale = "scale=360:250:flags=lanczos,setsar=1"
        outputs = [
            (["-an", "-vf", scale + ",fps=20", "-c:v", "libx264", "-preset", "slow",
              "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1"],
             "cat-banner-hq.mp4"),
            (["-frames:v", "1", "-vf", scale, "-c:v", "libwebp", "-quality", "65"],
             "cat-banner-hq-poster.webp"),
            (["-an", "-vf", scale + ",fps=10", "-c:v", "libwebp_anim", "-quality", "50", "-loop", "0"],
             "cat-banner-hq-fallback.webp"),
        ]
        for options, filename in outputs:
            destination = IMAGES / filename
            subprocess.run(base + options + [str(destination)], check=True)
            print(f"{filename}: {destination.stat().st_size:,} bytes")
        return
    optimize(IMAGES / "concac.webp", IMAGES / "nav-cat.webp", 50, 30)
    if args.ffmpeg:
        with Image.open(IMAGES / "cat-hb.webp") as image:
            image.seek(0)
            image.convert("RGB").save(IMAGES / "cat-banner-poster.webp", quality=45, method=6)
            # This source has sixty 100 ms frames, so preserve its ten fps timing.
            frames = []
            for frame in ImageSequence.Iterator(image):
                data = io.BytesIO()
                frame.convert("RGB").save(data, format="JPEG", quality=95)
                frames.append(data.getvalue())
        subprocess.run([
            args.ffmpeg, "-y", "-f", "image2pipe", "-vcodec", "mjpeg",
            "-framerate", "10", "-i", "pipe:0", "-an", "-c:v", "libvpx",
            "-b:v", "45k", "-crf", "35", "-deadline", "good", "-cpu-used", "2",
            str(IMAGES / "cat-banner.webm"),
        ], input=b"".join(frames), check=True)


if __name__ == "__main__":
    main()
