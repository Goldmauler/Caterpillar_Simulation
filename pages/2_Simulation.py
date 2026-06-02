from __future__ import annotations

import streamlit as st

from phanovex_common import ensure_state, inject_global_styles, load_inline_simulation_html, physics_result_images, render_header

st.set_page_config(page_title="Simulation", layout="wide")
ensure_state()
inject_global_styles()
st.session_state.active_page = "simulation"

render_header("Simulation", "Real physics validation for the carry-back reduction story.")
st.markdown("Use this page to focus on the DEM / tray-retention simulation without the model and analytics panels.")

sim_template = load_inline_simulation_html()
if sim_template:
    st.components.v1.html(sim_template, height=900, scrolling=False)
else:
    st.warning("Missing `cfd-simulation/visualization/index.html`.")

st.markdown("### Physics Simulation Results")
for i in range(0, len(physics_result_images()), 2):
    cols = st.columns(2)
    for col, item in zip(cols, physics_result_images()[i:i+2]):
        path, caption = item
        if st.session_state.get("show_sim_images", True):
            if st.session_state.get("debug_missing_images", False):
                col.caption(path)
            col.image(path, caption=caption, use_container_width=True)
