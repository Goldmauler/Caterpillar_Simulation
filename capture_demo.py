"""
capture_demo.py

Use Playwright to open the local Streamlit app and capture a sequence of screenshots,
then optionally combine them into a video using ffmpeg.

Usage:
  pip install -r requirements.txt
  playwright install
  streamlit run Phanovex_Demo_REZO.py
  python capture_demo.py --url http://localhost:8501 --out demo_frames --duration 12 --fps 10

If you have ffmpeg installed, combine frames with:
  ffmpeg -r 10 -pattern_type glob -i 'demo_frames/*.png' -c:v libx264 -pix_fmt yuv420p demo.mp4
"""
import argparse
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
import time

async def record(url, outdir, duration, fps):
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    interval = 1.0 / fps
    async with async_playwright() as p:
      print('Launching browser...')
      browser = await p.chromium.launch()
        page = await browser.new_page(viewport={'width':1600,'height':900})
        await page.goto(url)
        # wait for app to be ready
        await page.wait_for_timeout(2000)
        start = time.time()
        i = 0
        while time.time() - start < duration:
        fname = outdir / f'frame_{i:04d}.png'
        print(f'Capturing frame {i} -> {fname}')
        await page.screenshot(path=str(fname))
            i += 1
            await page.wait_for_timeout(int(interval*1000))
        await browser.close()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://localhost:8501')
    parser.add_argument('--out', dest='outdir', default='demo_frames')
    parser.add_argument('--duration', type=float, default=12.0)
    parser.add_argument('--fps', type=int, default=10)
    args = parser.parse_args()
    asyncio.run(record(args.url, args.outdir, args.duration, args.fps))

if __name__ == '__main__':
    main()
