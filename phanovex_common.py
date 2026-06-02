from __future__ import annotations

import json
import random
import time
from collections import deque
from pathlib import Path

import numpy as np
import plotly.graph_objects as go
import requests
import streamlit as st

ASSETS_DIR = Path("assets")
TEMPLATE_PATH = Path("threejs_component/index.html")
SIM_INDEX_PATH = Path("cfd-simulation/visualization/index.html")
SIM_STYLE_PATH = Path("cfd-simulation/visualization/style.css")
SIM_SCRIPT_PATH = Path("cfd-simulation/visualization/simulation.js")


def init_assets() -> None:
    ASSETS_DIR.mkdir(exist_ok=True)


def inject_global_styles() -> None:
    st.markdown(
        """
        <style>
        body { background:#0b0f16; color:#e8e8e8; }
        .hero { padding: 18px 20px; border-radius: 16px; background: linear-gradient(135deg, rgba(255,205,0,.10), rgba(15,18,28,.95)); border:1px solid rgba(255,205,0,.45); }
        .title { font-size: 46px; font-weight: 800; color:#FFCD00; margin:0; }
        .subtitle { font-size: 18px; color:#c6ccd6; margin-top:6px; }
        .panel { padding: 18px; border: 1px solid rgba(255,205,0,.18); border-radius: 16px; background: rgba(8,11,18,.96); }
        .section-label { display:inline-block; padding:8px 14px; border:1px solid #44ff88; border-radius:999px; color:#44ff88; background:rgba(68,255,136,.08); font-weight:700; margin-bottom:10px; }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_header(title: str, subtitle: str) -> None:
    st.markdown(f'<div class="hero"><div class="title">{title}</div><div class="subtitle">{subtitle}</div></div>', unsafe_allow_html=True)


def synthetic_reading(previous=None):
    base = previous or {"vision": 12.0, "weight": 12000.0, "pressure": 2.8, "moisture": 6.0}
    phase = random.choice(["haul", "dump", "idle"])
    if phase == "haul":
        weight = min(26000, base["weight"] + random.uniform(200, 1200))
        vision = min(100, base["vision"] + random.uniform(0.5, 3.0))
    elif phase == "dump":
        weight = max(5000, base["weight"] - random.uniform(2000, 8000))
        vision = max(0, base["vision"] - random.uniform(5, 25))
    else:
        weight = base["weight"] + random.uniform(-200, 200)
        vision = base["vision"] + random.uniform(-1.5, 1.5)
    return {
        "vision": round(vision, 2),
        "weight": round(weight, 1),
        "pressure": round(max(0.5, base["pressure"] + random.uniform(-0.15, 0.15)), 3),
        "moisture": round(min(100, max(0, base["moisture"] + random.uniform(-0.6, 0.6))), 2),
    }


def assign_cluster(vision, weight, pressure, moisture):
    risk = (vision * 0.4 + (pressure / 3.5) * 0.3 + (moisture / 10) * 0.2 + ((43000 - weight) / 2000) * 0.1) * 100
    if risk < 25:
        return 0, risk
    if risk < 50:
        return 1, risk
    if risk < 75:
        return 2, risk
    return 3, risk


def simple_kmeans(x, k=4, iterations=8):
    x = np.asarray(x, dtype=float)
    if len(x) == 0:
        return np.array([]), np.array([])
    centroids = x[np.random.choice(len(x), min(k, len(x)), replace=False)]
    for _ in range(iterations):
        dists = np.linalg.norm(x[:, None, :] - centroids[None, :, :], axis=2)
        labels = dists.argmin(axis=1)
        new_centroids = np.array([
            x[labels == j].mean(axis=0) if np.any(labels == j) else centroids[j]
            for j in range(len(centroids))
        ])
        if np.allclose(new_centroids, centroids):
            break
        centroids = new_centroids
    return labels, centroids


def ensure_state() -> None:
    init_assets()
    if "readings" not in st.session_state:
        st.session_state.readings = deque(maxlen=50)
    if "accuracy" not in st.session_state:
        st.session_state.accuracy = 68.0
    if "fleet_history" not in st.session_state:
        st.session_state.fleet_history = []
    if len(st.session_state.readings) == 0:
        for _ in range(16):
            previous = st.session_state.readings[-1] if st.session_state.readings else None
            st.session_state.readings.append(synthetic_reading(previous))
        st.session_state.fleet_history = [{"cycle": i + 1, "accuracy": 68 + i * 0.6} for i in range(len(st.session_state.readings))]


def latest_reading():
    ensure_state()
    return st.session_state.readings[-1]


def add_synthetic_reading():
    ensure_state()
    previous = st.session_state.readings[-1] if st.session_state.readings else None
    new = synthetic_reading(previous)
    st.session_state.readings.append(new)
    st.session_state.accuracy = min(94.0, st.session_state.accuracy + random.uniform(1.0, 3.0))
    st.session_state.fleet_history.append({"cycle": len(st.session_state.fleet_history) + 1, "accuracy": st.session_state.accuracy})
    return new


def get_sensor_payload(reading, before_after: str):
    cluster, risk = assign_cluster(reading["vision"], reading["weight"], reading["pressure"], reading["moisture"])
    return {
        "vision_carryback_%": reading["vision"],
        "weight_kg": reading["weight"],
        "pressure_bar": reading["pressure"],
        "moisture_%": reading["moisture"],
        "risk_%": int(min(99, risk)),
        "cluster": cluster + 1,
        "before_after": before_after.lower(),
    }


def load_template():
    if not TEMPLATE_PATH.exists():
        return None
    return TEMPLATE_PATH.read_text(encoding="utf-8")


def load_inline_simulation_html():
    if not SIM_INDEX_PATH.exists() or not SIM_STYLE_PATH.exists() or not SIM_SCRIPT_PATH.exists():
        return None
    html = SIM_INDEX_PATH.read_text(encoding="utf-8")
    css = SIM_STYLE_PATH.read_text(encoding="utf-8")
    script = SIM_SCRIPT_PATH.read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
    html = html.replace('<script src="simulation.js"></script>', f'<script>{script}</script>')
    return html


def viewer_html(sensor_payload, before_after: str, enable_bloom: bool, enable_lens: bool, enable_grain: bool):
    template = load_template()
    if not template:
        return None
    return (
        template.replace("%%SENSOR_DATA%%", json.dumps(sensor_payload))
        .replace("%%BEFORE_AFTER%%", before_after.lower())
        .replace("%%ENABLE_BLOOM%%", "true" if enable_bloom else "false")
        .replace("%%ENABLE_LENS%%", "true" if enable_lens else "false")
        .replace("%%ENABLE_GRAIN%%", "true" if enable_grain else "false")
    )


def render_sidebar_controls(include_demo_button: bool = True):
    with st.sidebar.expander("Configuration", expanded=True):
        mode = st.radio("Mode", ["DEMO MODE (Synthetic)", "LIVE MODE (Real Sensors)"], index=0, key=f"mode_{st.session_state.get('active_page', 'home')}")
        esp32_ip = st.text_input("ESP32 IP", value="192.168.4.1", key=f"esp32_{st.session_state.get('active_page', 'home')}")
        before_after = st.radio("Liner View", ["Before", "After"], index=0, key=f"liner_{st.session_state.get('active_page', 'home')}")
        enable_bloom = st.checkbox("Enable Bloom", True, key=f"bloom_{st.session_state.get('active_page', 'home')}")
        enable_lens = st.checkbox("Enable Lens Dirt", True, key=f"lens_{st.session_state.get('active_page', 'home')}")
        enable_grain = st.checkbox("Enable Film Grain", True, key=f"grain_{st.session_state.get('active_page', 'home')}")
        haul_clicked = st.button("Simulate New Haul") if include_demo_button else False
    return {
        "mode": mode,
        "esp32_ip": esp32_ip,
        "before_after": before_after,
        "enable_bloom": enable_bloom,
        "enable_lens": enable_lens,
        "enable_grain": enable_grain,
        "simulate": haul_clicked,
    }


def gauge_figure(value, title):
    fig = go.Figure(go.Indicator(domain={"x": [0, 1], "y": [0, 1]}, value=value, mode="gauge+number", title={"text": title}, gauge={"axis": {"range": [0, 100]}, "bar": {"color": "#FFCD00"}}))
    fig.update_layout(height=200, paper_bgcolor="#0b0f16", font_color="#e8e8e8", margin=dict(l=0, r=0, t=30, b=0))
    return fig


def fleet_accuracy_figure():
    ensure_state()
    fleet_df = st.session_state.fleet_history
    fig = go.Figure()
    if fleet_df:
        fig.add_trace(go.Scatter(x=[p["cycle"] for p in fleet_df], y=[p["accuracy"] for p in fleet_df], mode="lines+markers", line=dict(color="#FFCD00", width=3), marker=dict(size=6, color="#FFCD00"), name="Accuracy"))
    fig.update_layout(height=300, paper_bgcolor="#0b0f16", plot_bgcolor="#0b0f16", font_color="#e8e8e8", xaxis_title="Fleet Cycle", yaxis_title="Accuracy %", yaxis=dict(range=[65, 100]))
    return fig


def learning_figure():
    ensure_state()
    rows = list(st.session_state.readings)
    if not rows:
        return None, None
    x = np.array([[r["vision"], r["weight"] / 1000.0, r["pressure"], r["moisture"]] for r in rows])
    labels, _ = simple_kmeans(x, 4)
    fig = go.Figure()
    for j in range(max(1, int(labels.max() + 1) if len(labels) else 1)):
        idx = np.where(labels == j)[0] if len(labels) else []
        if len(idx) == 0:
            continue
        fig.add_trace(go.Scatter3d(x=x[idx, 0], y=x[idx, 1], z=x[idx, 2], mode="markers", marker=dict(size=4, opacity=0.55, color=idx, colorscale="Viridis"), name=f"Cluster {j+1}"))
    last = rows[-1]
    fig.add_trace(go.Scatter3d(x=[last["vision"]], y=[last["weight"] / 1000.0], z=[last["pressure"]], mode="markers", marker=dict(size=12, color="red"), name="Current"))
    fig.update_layout(height=430, paper_bgcolor="#0b0f16", plot_bgcolor="#0b0f16", font_color="#e8e8e8", scene=dict(xaxis_title="Vision %", yaxis_title="Weight (t)", zaxis_title="Pressure"))
    return fig, last


def physics_result_images():
    return [
        ("cfd-simulation/results/carry_back_dashboard.png", "Carry-back Dashboard"),
        ("cfd-simulation/results/dem_dashboard.png", "DEM Dashboard"),
        ("cfd-simulation/results/retention_comparison.png", "Retention Comparison"),
        ("cfd-simulation/results/physics_mechanism.png", "Physics Mechanism"),
        ("cfd-simulation/results/groove_channeling.png", "Groove Channeling"),
        ("cfd-simulation/results/surface_detail.png", "Surface Detail"),
    ]


def update_demo_state(mode: str, esp32_ip: str):
    ensure_state()
    if mode.startswith("DEMO"):
        new = synthetic_reading(st.session_state.readings[-1] if st.session_state.readings else None)
    else:
        try:
            data = requests.get(f"http://{esp32_ip}/data", timeout=1.0).json()
            new = {
                "vision": float(data.get("vision", 0)),
                "weight": float(data.get("weight", 0)),
                "pressure": float(data.get("pressure", 0)),
                "moisture": float(data.get("moisture", 0)),
            }
        except Exception:
            new = synthetic_reading(st.session_state.readings[-1] if st.session_state.readings else None)
    st.session_state.readings.append(new)
    st.session_state.accuracy = min(94.0, st.session_state.accuracy + random.uniform(0.2, 0.8))
    st.session_state.fleet_history.append({"cycle": len(st.session_state.fleet_history) + 1, "accuracy": st.session_state.accuracy})
    return new
