# 🚀 AI Truck Retrofit Visualization Pipeline - Complete Setup

## Overview

This automated pipeline generates photorealistic 3D truck retrofits with AI, then simulates how they physically fit using Blender's physics engine.

**Timeline**: ~2-4 hours total (mostly AI generation, automation does the rest)

---

## STEP 1: Generate Models with AI (30-60 minutes)

### 1.1 Create Meshy.ai Account (Free)

- Go to **meshy.ai**
- Sign up with email (free tier = 100 credits/month, ~5-10 quality generations)
- Alternative: **tripo3d.ai** (similar free credits)

### 1.2 Generate Truck Models

Open `MESHY_PROMPTS.md` in this folder and copy the **3 truck prompts**:

For each truck:

1. Go to Meshy.ai → "Text to 3D"
2. Paste prompt from `MESHY_PROMPTS.md` (e.g., "Photorealistic Caterpillar 797F...")
3. Click **Generate** (takes 2-5 minutes per model)
4. Select **High Detail** quality
5. **Download** as `.blend` file (or `.glb`)
6. Save to: `C:\Users\vimal\Desktop\proto\models\`
   - Name: `truck_cat797f.blend`, `truck_komatsu_pc8k.blend`, `truck_volvo_fmx.blend`

**Total**: ~15-20 minutes for 3 trucks (you can generate in parallel tabs)

### 1.3 Generate Retrofit Models (Same Process)

Use the **5 retrofit prompts** from `MESHY_PROMPTS.md`:

1. Paste retrofit prompt
2. Generate (these are usually faster, ~2 min each)
3. Download as `.blend`
4. Save to: `C:\Users\vimal\Desktop\proto\models\`
   - Names: `retrofit_dumbed.blend`, `retrofit_crane.blend`, `retrofit_sensor.blend`, `retrofit_winch.blend`, `retrofit_carrier.blend`

**Total**: ~15-20 minutes for 5 retrofits

**Free Tier Tip**: Meshy gives ~100 credits. Each generation uses ~15-20 credits. Prioritize:

- **Must Have**: 3 trucks + 3 top retrofits (9 generations = ~150 credits)
- **Nice to Have**: All 5 retrofits (use free tier strategically or wait for monthly reset)

---

## STEP 2: Set Up Blender (5 minutes)

### 2.1 Install Blender (Free)

- Download from **blender.org** (version 4.0+)
- Install (default settings fine)

### 2.2 Organize Your Workspace

```
C:\Users\vimal\Desktop\proto\
├── models\                    ← Download AI models here
│   ├── truck_cat797f.blend
│   ├── truck_komatsu_pc8k.blend
│   ├── truck_volvo_fmx.blend
│   ├── retrofit_dumbed.blend
│   ├── retrofit_crane.blend
│   ├── retrofit_sensor.blend
│   ├── retrofit_winch.blend
│   └── retrofit_carrier.blend
├── renders\                   ← Outputs will save here
├── MESHY_PROMPTS.md          ← (Already here)
├── blender_retrofit_simulator.py  ← (Already here)
└── SETUP_GUIDE.md            ← (This file)
```

Create the `models` and `renders` folders if they don't exist.

---

## STEP 3: Run Automatic Simulation & Rendering (20-30 minutes)

### 3.1 Open Blender

- Launch Blender
- Create a new project (or open default)

### 3.2 Run the Automation Script

1. Go to **Scripting** tab (top of screen)
2. Open **`blender_retrofit_simulator.py`** (File → Open Text Block)
3. Click **Play** button (or press **Alt+P**)
4. Watch the console output

**What happens automatically:**

- Imports each truck + retrofit combo
- Positions retrofit above truck
- Runs physics simulation (retrofit drops and locks)
- Sets up pro lighting (key light + fill light + camera)
- Renders 250-frame animation
- Saves `.mp4` to `renders\` folder

**Output**: One `.mp4` file per truck-retrofit combo (~15 videos total)

- Example: `truck_cat797f_retrofit_dumbed.mp4`

### 3.3 Monitor Progress

Console will show:

```
======================================================================
BLENDER RETROFIT FITTING SIMULATOR
======================================================================

>>> Processing: truck_cat797f + retrofit_dumbed
  ✓ Imported truck: truck_cat797f
  ✓ Imported retrofit: retrofit_dumbed
  ⚙ Running physics simulation...
  ✓ Render saved: truck_cat797f_retrofit_dumbed.mp4

>>> Processing: truck_cat797f + retrofit_crane
  ✓ Imported truck: truck_cat797f
  ...
```

---

## STEP 4: Review & Customize (Optional, 10-15 minutes)

### 4.1 View Rendered Videos

Open `renders\` folder and play `.mp4` files

**Expected Output:**

- Photorealistic truck + retrofit
- Retrofit physically drops and locks into place
- Professional industrial lighting
- High-quality materials and reflections

### 4.2 Customize Physics (Optional)

Edit `blender_retrofit_simulator.py` to adjust:

```python
# Make retrofit heavier (falls slower)
setup_rigid_body_physics(retrofit, mass=100.0, obj_type='ACTIVE')

# Change drop height
offset_height = truck_size.z + retrofit_size.z + 5.0  # Increase from 2.0

# Change simulation duration
simulate_fitting(duration_frames=500)  # Longer = slower motion

# Change render quality
bpy.context.scene.cycles.samples = 512  # Higher = more realistic but slower
```

### 4.3 Customize Lighting (Optional)

```python
# Brighter key light
light_data.energy = 2000  # Was 1500

# Different camera angle
camera_obj.location = (10, 10, 8)  # x, y, height
camera_obj.rotation_euler = (1.2, 0, 1.0)  # Different angle
```

---

## STEP 5: MAXIMUM REALISM - Unreal Engine (Optional, 30-45 minutes)

If you want **next-gen cinematic realism** with real-time interactive demo:

### 5.1 Install Unreal Engine 5 (Free)

- Download from **unrealengine.com**
- Epic Games Launcher → Unreal Engine → Install

### 5.2 Export from Blender to Unreal

1. In Blender, select truck + retrofit objects
2. **File → Export → FBX** (or use `.glb`)
3. Save to: `C:\Users\vimal\Desktop\proto\unreal_assets\`

### 5.3 Import to Unreal

1. Create new Unreal project (Blank 3D template)
2. **Content Browser → Import**
3. Select your `.fbx` / `.glb` files
4. Check **Import Mesh**, **Create Physics Assets**, **Import Materials**

### 5.4 Set Up Lumen Lighting (Unreal's Real-Time Raytracing)

1. Place truck + retrofit in scene
2. **Place Actor → Light → Sky Light** (auto-generates realistic lighting)
3. Enable **Lumen** (Project Settings → Rendering → Global Illumination)
4. Press **Play** to see real-time physics + raytracing

**Result**: Interactive 3D scene where you can see retrofits in real-time with global illumination + realistic physics

---

## TIMELINE SUMMARY

| Step      | Task                  | Time          | Status                         |
| --------- | --------------------- | ------------- | ------------------------------ |
| 1.1       | Meshy.ai signup       | 2 min         | Quick                          |
| 1.2       | Generate 3 trucks     | 15-20 min     | Parallel (can do simultaneous) |
| 1.3       | Generate 5 retrofits  | 15-20 min     | Parallel                       |
| 2.1       | Install Blender       | 5 min         | Straightforward                |
| 2.2       | Organize folders      | 1 min         | Simple                         |
| 3.1-3.3   | Run automation script | 20-30 min     | **Fully automated**            |
| 4         | Review + customize    | 10-15 min     | Optional                       |
| **Total** |                       | **70-95 min** | **~1.5 hours**                 |

---

## TROUBLESHOOTING

### "Model import failed"

- Check file format: Must be `.blend`, `.obj`, or `.glb`
- Check file path: Models must be in `C:\Users\vimal\Desktop\proto\models\`
- Verify filenames match script exactly (case-sensitive recommended)

### "Physics simulation not visible"

- Make sure **Rigid Body Physics** is enabled (check script output)
- Increase simulation time: `simulate_fitting(duration_frames=500)`
- Check lighting — it might be too dark

### "Render taking forever"

- Reduce samples: `bpy.context.scene.cycles.samples = 128` (was 256)
- Reduce resolution: `resolution_x = 1280, resolution_y = 720` (was 1920x1080)
- Skip rendering first pass (just view physics result in viewport)

### "Meshy.ai out of credits"

- Free tier resets monthly — wait for reset
- OR: Buy more credits ($10 = ~50 generations)
- OR: Use Tripo3D (alternative with free tier)

---

## PRO TIPS FOR HACKATHON

1. **Generate multiple variants**: Generate 5 trucks × 5 retrofits = 25 unique scenarios
2. **Create comparison video**: Render side-by-side best truck + best retrofit
3. **Add text overlay**: Use video editor (DaVinci Resolve - free) to add titles
4. **Export to MP4 & GIF**: Share on social media / presentation
5. **Unreal for live demo**: If time allows, run real-time demo in Unreal (wow factor!)

---

## NEXT: CUSTOMIZE FOR YOUR HACKATHON IDEA

Edit `MESHY_PROMPTS.md` to match your project:

- Different industries? (agriculture, construction, autonomous delivery)
- Different materials? (composite, aluminum, carbon fiber)
- Different retrofit purposes? (sensors, renewable energy, storage, etc.)

Re-run the prompts → Let AI generate new models → Re-run script

**Result: Professional-grade visualization with minimal manual work. 🎬✨**

---

## SUPPORT

- **Meshy.ai Docs**: meshy.ai/documentation
- **Blender Python API**: docs.blender.org/api
- **Unreal Engine 5 Docs**: docs.unrealengine.com

Good luck with your project! 🚀
