from __future__ import annotations

import streamlit as st

from phanovex_common import ensure_state, inject_global_styles, latest_reading, render_header

st.set_page_config(page_title="Phanovex — Home", layout="wide")
ensure_state()
inject_global_styles()
st.session_state.active_page = "home"

render_header("Phanovex", "Real-time Carry-back Prevention")
st.markdown("This home page is now only a hub. The truck viewer, simulation, cluster learning, and fleet training each live on their own page.")

reading = latest_reading()
left, right = st.columns([1, 1])
with left:
    st.markdown("### Quick Start")
    st.info("Use the Streamlit sidebar to open Truck Viewer, Simulation, Cluster Learning, and Fleet Training.")
    st.markdown("- Truck Viewer\n- Simulation\n- Cluster Learning\n- Fleet Training")
with right:
    st.markdown("### Current Snapshot")
    st.metric("Vision Carryback %", f"{reading['vision']}%")
    st.metric("Weight (kg)", f"{int(reading['weight']):,}")
    st.metric("Pressure (bar)", f"{reading['pressure']}")
    st.metric("Moisture %", f"{reading['moisture']}%")

st.markdown("### What changed")
st.write("The dashboard is no longer stacked in one page. Each module now has a focused page so the layout stays readable.")
