# Sensor Prototype Update - Y-Axis Falling & Highlighting

## Changes Made to `blender_retrofit_simulator.py`

### 1. **Screw & Liner Y-Axis Animation**
   - ✅ Screws now fall across the **Y-axis (forward direction)**
   - ✅ Liners now fall across the **Y-axis (forward direction)**
   - ✅ Animation range: 3m forward start → 1.5m mid-fall → final position
   - ✅ Screws spin during Y-axis drop for realistic fastening effect

### 2. **Sensor Highlighting Material**
   - ✅ All sensors get **bright green highlight material**
   - ✅ Green color: (0.1, 0.9, 0.3) with emission strength 0.8
   - ✅ Metallic finish (0.3) with smooth roughness (0.4)
   - ✅ Material applied automatically during animation setup

### 3. **Sensor Detection Update**
   - ✅ Updated `SENSOR_HINTS` to include:
     - `"screw"` - for screw objects
     - `"liner"` - for liner components
   - ✅ Existing hints: sensor, lidar, radar, camera, gps, etc.

### 4. **New Export Function**
   - ✅ Added `extract_updated_blend_file()` function
   - ✅ Saves updated blend file with sensor placements & animations
   - ✅ Exports to: `untitled_updated.blend`

---

## How to Run the Simulation

### Step 1: Open Blender with your current untitled.blend
```
- Open Blender
- File → Open → untitled.blend (with screws and liner added)
```

### Step 2: Run the Automation Script
```
- Go to Scripting tab in Blender
- Open: blender_retrofit_simulator.py
- Press Alt+P to run
```

### Step 3: Watch the Magic Happen
The script will:
1. ✅ Detect truck and retrofit
2. ✅ Find all sensors (screws, liners, cameras, etc.)
3. ✅ Apply green highlight materials to all sensors
4. ✅ Animate screws/liners falling across Y-axis
5. ✅ Animate other sensors with directional movement
6. ✅ Run 60-frame physics simulation
7. ✅ Extract updated blend files with sensor placements

---

## Output Files

| File | Location | Purpose |
|------|----------|---------|
| `current_scene_fit.blend` | `renders/` | Simulation with physics keyframes |
| `untitled_updated.blend` | `proto/` | Updated blend file with sensor placement ratios |

---

## Sensor Animation Summary

| Sensor Type | Animation | Direction | Notes |
|-------------|-----------|-----------|-------|
| **Screw** | Drop + Spin | Y-axis forward | Falls 3m forward, spins during drop |
| **Liner** | Drop + Rotate | Y-axis forward | Falls 3m forward with rotation |
| **Camera** | Drop | Z-axis (vertical) | Falls from top |
| **Left Sensors** | Slide | X-axis (left) | Slides in from left side |
| **Right Sensors** | Slide | X-axis (right) | Slides in from right side |
| **Other Sensors** | Slide | Y-axis (front) | Default forward slide |

---

## Material Specification

**Sensor Highlight Material:**
- **Color:** Green (RGB: 0.1, 0.9, 0.3)
- **Metallic:** 0.3
- **Roughness:** 0.4
- **Emission:** Green (0.05, 0.3, 0.0) at strength 0.8
- **Blend Mode:** Alpha blend for visibility

---

## Next Steps

1. **Run the script** in Blender (Alt+P in Scripting tab)
2. **Check renders/** folder for `current_scene_fit.blend`
3. **Check proto/** folder for `untitled_updated.blend`
4. **Use `untitled_updated.blend`** for new scenes with updated sensor placements
5. **Create new simulations** using the updated blend file

---

## Troubleshooting

**Sensors not detected?**
- Make sure object names contain: "screw", "liner", "sensor", "camera", etc.
- Rename objects to include these keywords

**Green material not showing?**
- Switch viewport to Material Preview or Rendered mode (Z key)
- Ensure EEVEE or Cycles rendering is enabled

**Y-axis animation not working?**
- Check that screws and liners are actual Blender objects
- Verify object names contain "screw" or "liner"

---

**Status: ✅ READY FOR SIMULATION**

🚀 Open Blender, run the script (Alt+P), and watch your retrofit fit!
