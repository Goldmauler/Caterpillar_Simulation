from __future__ import annotations

import streamlit as st

from phanovex_common import ensure_state, fleet_accuracy_figure, inject_global_styles, render_header, render_sidebar_controls

st.set_page_config(page_title="Fleet Training", layout="wide")
ensure_state()
inject_global_styles()
st.session_state.active_page = "fleet"

render_header("Fleet Training", "Track fleet-level accuracy growth and cost impact on its own page.")
config = render_sidebar_controls(include_demo_button=False)

fleet_fig = fleet_accuracy_figure()
left, right = st.columns([1.15, 0.85])
with left:
    st.plotly_chart(fleet_fig, use_container_width=True)
with right:
    st.markdown("### Fleet Summary")
    st.metric("Cluster Accuracy", f"{int(st.session_state.accuracy)}%")
    st.progress(min(1.0, st.session_state.accuracy / 100.0))
    st.markdown('<div style="padding:18px;border:1px solid #FFCD00;border-radius:14px;background:#111"><div style="font-size:38px;color:#FFCD00;font-weight:800">₹48.7 Lakh</div><div style="color:#bfc6d4">Estimated annual savings</div></div>', unsafe_allow_html=True)
    st.markdown("This page keeps the fleet-learning story separate from the truck view and simulation so it is easier to read.")
    if st.button("Train One Fleet Cycle"):
        from phanovex_common import update_demo_state
        update_demo_state(config["mode"], config["esp32_ip"])
        st.rerun()
