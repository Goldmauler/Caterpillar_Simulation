from __future__ import annotations

import streamlit as st

from phanovex_common import (
    assign_cluster,
    ensure_state,
    gauge_figure,
    get_sensor_payload,
    inject_global_styles,
    latest_reading,
    render_header,
    render_sidebar_controls,
    viewer_html,
)

st.set_page_config(page_title="Truck Viewer", layout="wide")
ensure_state()
inject_global_styles()
st.session_state.active_page = "truck"

render_header("Truck Viewer", "Embedded 3D truck, sensor glow, and liner comparison in one focused page.")
config = render_sidebar_controls(include_demo_button=True)

if config["simulate"]:
    from phanovex_common import add_synthetic_reading
    add_synthetic_reading()
    st.rerun()

reading = latest_reading()
cluster, risk = assign_cluster(reading["vision"], reading["weight"], reading["pressure"], reading["moisture"])
sensor_payload = get_sensor_payload(reading, config["before_after"])

metric_cols = st.columns(4)
metric_cols[0].metric("Vision Carryback %", f"{reading['vision']}%")
metric_cols[1].metric("Weight (kg)", f"{int(reading['weight']):,}")
metric_cols[2].metric("Pressure (bar)", f"{reading['pressure']}")
metric_cols[3].metric("Moisture %", f"{reading['moisture']}%")

left, right = st.columns([1.05, 0.95])
with left:
    html = viewer_html(sensor_payload, config["before_after"], config["enable_bloom"], config["enable_lens"], config["enable_grain"])
    if html:
        st.components.v1.html(html, height=620, scrolling=False)
    else:
        st.warning("Missing `threejs_component/index.html`.")

with right:
    st.markdown("### Live Gauges")
    g1, g2 = st.columns(2)
    g1.plotly_chart(gauge_figure(reading["vision"], "Vision %"), use_container_width=True)
    g2.plotly_chart(gauge_figure(min(100, reading["weight"] / 300.0), "Weight %"), use_container_width=True)
    g3, g4 = st.columns(2)
    g3.plotly_chart(gauge_figure(min(100, reading["pressure"] / 4.0 * 100), "Pressure %"), use_container_width=True)
    g4.plotly_chart(gauge_figure(reading["moisture"], "Moisture %"), use_container_width=True)
    st.markdown("### Context")
    st.info(f"Cluster {cluster + 1} | Risk {int(risk)}% | View: {config['before_after']}")
    st.markdown("The 3D truck viewer is isolated here so you can focus on the model and sensor overlays without the other analytics sections crowding it out.")
