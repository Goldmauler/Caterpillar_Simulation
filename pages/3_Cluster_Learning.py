from __future__ import annotations

import streamlit as st

from phanovex_common import add_synthetic_reading, ensure_state, inject_global_styles, learning_figure, render_header, render_sidebar_controls

st.set_page_config(page_title="Cluster Learning", layout="wide")
ensure_state()
inject_global_styles()
st.session_state.active_page = "cluster"

render_header("Cluster Learning", "See the evolving 3D cluster map and the current haul state in isolation.")
config = render_sidebar_controls(include_demo_button=True)

if config["simulate"]:
    add_synthetic_reading()
    st.rerun()

fig, last = learning_figure()
if fig is None:
    st.info("No sensor history yet.")
else:
    left, right = st.columns([1.2, 0.8])
    with left:
        st.plotly_chart(fig, use_container_width=True)
    with right:
        st.markdown("### Current State")
        st.metric("Vision Carryback %", f"{last['vision']}%")
        st.metric("Weight (kg)", f"{int(last['weight']):,}")
        st.metric("Pressure (bar)", f"{last['pressure']}")
        st.metric("Moisture %", f"{last['moisture']}%")
        st.markdown("The scatter plot updates from the same synthetic or live sensor stream used by the other pages.")
