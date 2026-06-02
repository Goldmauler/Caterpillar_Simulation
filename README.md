# Phanovex Demo — REZO

Stunning Streamlit demo showcasing a 3D truck viewer with live/synthetic sensor data, clustering, and fleet learning visuals.

Quick start
1. Create a Python environment and install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

2. Export your truck model from Blender to `assets/truck.glb`:
   - File → Export → glTF 2.0 (.glb)
   - Format: GLB, Apply Modifiers, Include: Selected Objects

3. Place optional high-res renders at `assets/before.jpg` and `assets/after.jpg`.

4. Run the demo:

```bash
streamlit run Phanovex_Demo_REZO.py
```

Live Mode
- Use the sidebar `LIVE MODE` and set your ESP32 IP. The app will attempt to fetch `http://<ESP32_IP>/data` returning JSON with keys: `vision`, `weight`, `pressure`, `moisture`.

Controls
- Press `d` inside the 3D view to trigger a dump particle demo.
- Press `r` to reset the camera.

Capture demo video
- Install Playwright and run the capture script to record frames:

```bash
pip install -r requirements.txt
playwright install
streamlit run Phanovex_Demo_REZO.py
python capture_demo.py --url http://localhost:8501 --out demo_frames --duration 12 --fps 12
```

Then combine frames using `ffmpeg`:

```bash
ffmpeg -r 12 -pattern_type glob -i 'demo_frames/*.png' -c:v libx264 -pix_fmt yuv420p demo.mp4
```

Files of interest
- `Phanovex_Demo_REZO.py` — main Streamlit app
- `threejs_component/index.html` — embedded Three.js viewer used by the app
- `assets/truck.glb` — your exported GLB model

Contact
- For presentation polish (shaders, baked textures, lens flares) contact the creator.
