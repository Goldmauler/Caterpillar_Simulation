# -*- coding: utf-8 -*-
"""Generate STL surfaces for 3 cases: flat, grooved, wave+groove.
Outputs ASCII STL files compatible with LIGGGHTS mesh/surface import."""
import numpy as np, struct, os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'stl')
os.makedirs(OUT, exist_ok=True)

def write_ascii_stl(path, verts, name="surface"):
    """verts: list of (v1,v2,v3) triangles, each vi=(x,y,z)."""
    with open(path, 'w') as f:
        f.write(f"solid {name}\n")
        for v1,v2,v3 in verts:
            e1 = np.array(v2)-np.array(v1)
            e2 = np.array(v3)-np.array(v1)
            n = np.cross(e1,e2)
            nm = np.linalg.norm(n)
            if nm > 0: n = n/nm
            else: n = np.array([0,0,1])
            f.write(f"  facet normal {n[0]:.6e} {n[1]:.6e} {n[2]:.6e}\n")
            f.write("    outer loop\n")
            for v in [v1,v2,v3]:
                f.write(f"      vertex {v[0]:.6e} {v[1]:.6e} {v[2]:.6e}\n")
            f.write("    endloop\n  endfacet\n")
        f.write(f"endsolid {name}\n")
    print(f"  Written: {path} ({len(verts)} triangles)")

def mesh_to_triangles(X, Y, Z):
    tris = []
    ny, nx = X.shape
    for i in range(ny-1):
        for j in range(nx-1):
            v00 = (X[i,j], Y[i,j], Z[i,j])
            v10 = (X[i,j+1], Y[i,j+1], Z[i,j+1])
            v01 = (X[i+1,j], Y[i+1,j], Z[i+1,j])
            v11 = (X[i+1,j+1], Y[i+1,j+1], Z[i+1,j+1])
            tris.append((v00, v10, v01))
            tris.append((v10, v11, v01))
    return tris

def make_box_stl(Lx, Ly, H, bottom_z_func, name, filepath):
    """Create a tray: textured bottom + 4 walls (open top)."""
    # Bottom surface
    nx, ny = 100, 50
    x = np.linspace(0, Lx, nx)
    y = np.linspace(0, Ly, ny)
    X, Y = np.meshgrid(x, y)
    Z = bottom_z_func(X, Y)
    tris = mesh_to_triangles(X, Y, Z)

    # Walls (4 sides)
    nw = 10
    # Front wall (x=Lx)
    yw = np.linspace(0, Ly, ny)
    zw = np.linspace(0, H, nw)
    Yw, Zw = np.meshgrid(yw, zw)
    Xw = np.full_like(Yw, Lx)
    tris += mesh_to_triangles(Xw, Yw, Zw)
    # Back wall (x=0)
    Xw = np.full_like(Yw, 0)
    tris += mesh_to_triangles(Xw, Yw, Zw)
    # Left wall (y=0)
    xw = np.linspace(0, Lx, nx)
    Xw2, Zw2 = np.meshgrid(xw, zw)
    Yw2 = np.full_like(Xw2, 0)
    tris += mesh_to_triangles(Xw2, Yw2, Zw2)
    # Right wall (y=Ly)
    Yw2 = np.full_like(Xw2, Ly)
    tris += mesh_to_triangles(Xw2, Yw2, Zw2)

    write_ascii_stl(filepath, tris, name)
    return filepath

# Surface functions
def flat_bottom(X, Y):
    return np.zeros_like(X)

def grooved_bottom(X, Y):
    depth, spacing = 0.003, 0.008
    th = np.radians(10.0)
    coord = X*np.sin(th) + Y*np.cos(th)
    phase = (coord % spacing) / spacing
    return np.where(phase < 0.5, depth*2*phase, depth*2*(1-phase))

def wave_groove_bottom(X, Y):
    zg = grooved_bottom(X, Y)
    zw = 0.0015*np.sin(2*np.pi*X/0.03)*np.cos(2*np.pi*Y/0.05)
    return zg + zw

if __name__ == '__main__':
    Lx, Ly, H = 1.0, 0.5, 0.15
    print("Generating STL tray geometries...")
    make_box_stl(Lx, Ly, H, flat_bottom, "flat_tray",
                 os.path.join(OUT, "tray_flat.stl"))
    make_box_stl(Lx, Ly, H, grooved_bottom, "grooved_tray",
                 os.path.join(OUT, "tray_grooved.stl"))
    make_box_stl(Lx, Ly, H, wave_groove_bottom, "wave_groove_tray",
                 os.path.join(OUT, "tray_wave_groove.stl"))
    print("Done! STL files in:", OUT)
