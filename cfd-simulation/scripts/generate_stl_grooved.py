"""
STL Surface Generator: Cactus-Inspired Directional V-Grooves
=============================================================
Generates a 1m x 0.5m surface with biomimetic V-shaped grooves
inspired by cactus spine microstructure for directional flow.

Groove Parameters:
- Depth: 3mm
- Spacing: 8mm center-to-center
- V-angle: 60° included angle
- Direction angle: 10° toward rear (x-direction)
- Pattern: Parallel V-channels for material channeling

Output: grooved_surface.stl for use with snappyHexMesh

Requirements: pip install numpy numpy-stl
"""

import numpy as np
import os

def generate_grooved_surface():
    """Generate V-groove surface STL using raw binary STL format."""

    # Surface dimensions
    Lx = 1.0       # Length (m)
    Ly = 0.5       # Width (m)

    # Groove parameters
    groove_depth = 0.003    # 3mm depth
    groove_spacing = 0.008  # 8mm center-to-center
    groove_angle = 60.0     # V-angle (degrees)
    direction_angle = 10.0  # Angled toward rear (degrees)

    # Mesh resolution
    nx = 500    # Points along x
    ny = 250    # Points along y

    x = np.linspace(0, Lx, nx)
    y = np.linspace(0, Ly, ny)
    X, Y = np.meshgrid(x, y)

    # Create groove profile (V-shape, angled)
    # Rotate coordinate system by direction_angle
    theta = np.radians(direction_angle)
    # Coordinate along groove perpendicular direction
    groove_coord = X * np.sin(theta) + Y * np.cos(theta)

    # V-groove profile: periodic triangular wave
    period = groove_spacing
    phase = (groove_coord % period) / period  # Normalized 0-1

    # Triangular wave: V-shape
    Z = np.where(phase < 0.5,
                 -groove_depth * (1 - 2 * phase),  # Descending
                 -groove_depth * (2 * phase - 1))   # Ascending
    # Shift so peaks are at z=0
    Z = Z + groove_depth

    # Bottom surface (flat base below grooves)
    Z_bottom = np.full_like(Z, -groove_depth * 1.5)

    # Generate triangulated surface mesh
    triangles = []

    for i in range(ny - 1):
        for j in range(nx - 1):
            # Top surface: two triangles per quad
            # Triangle 1
            v1 = [X[i, j], Y[i, j], Z[i, j]]
            v2 = [X[i, j+1], Y[i, j+1], Z[i, j+1]]
            v3 = [X[i+1, j], Y[i+1, j], Z[i+1, j]]

            # Normal calculation
            e1 = np.array(v2) - np.array(v1)
            e2 = np.array(v3) - np.array(v1)
            normal = np.cross(e1, e2)
            norm_mag = np.linalg.norm(normal)
            if norm_mag > 0:
                normal = normal / norm_mag

            triangles.append((normal, v1, v2, v3))

            # Triangle 2
            v1 = [X[i, j+1], Y[i, j+1], Z[i, j+1]]
            v2 = [X[i+1, j+1], Y[i+1, j+1], Z[i+1, j+1]]
            v3 = [X[i+1, j], Y[i+1, j], Z[i+1, j]]

            e1 = np.array(v2) - np.array(v1)
            e2 = np.array(v3) - np.array(v1)
            normal = np.cross(e1, e2)
            norm_mag = np.linalg.norm(normal)
            if norm_mag > 0:
                normal = normal / norm_mag

            triangles.append((normal, v1, v2, v3))

    # Write binary STL
    output_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)),
                              'case2-grooved', 'constant', 'triSurface')
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, 'grooved_surface.stl')

    write_binary_stl(filepath, triangles)
    print(f"Generated grooved surface: {filepath}")
    print(f"  Dimensions: {Lx}m x {Ly}m")
    print(f"  Groove depth: {groove_depth*1000}mm")
    print(f"  Groove spacing: {groove_spacing*1000}mm")
    print(f"  Direction angle: {direction_angle}°")
    print(f"  Triangles: {len(triangles)}")
    return filepath


def write_binary_stl(filepath, triangles):
    """Write triangles to binary STL file."""
    import struct

    with open(filepath, 'wb') as f:
        # 80-byte header
        header = b'Binary STL - Cactus Groove Surface' + b'\0' * 46
        f.write(header[:80])

        # Number of triangles
        f.write(struct.pack('<I', len(triangles)))

        # Triangle data
        for normal, v1, v2, v3 in triangles:
            # Normal vector (3 floats)
            f.write(struct.pack('<3f', *normal))
            # Vertex 1 (3 floats)
            f.write(struct.pack('<3f', *v1))
            # Vertex 2 (3 floats)
            f.write(struct.pack('<3f', *v2))
            # Vertex 3 (3 floats)
            f.write(struct.pack('<3f', *v3))
            # Attribute byte count
            f.write(struct.pack('<H', 0))


if __name__ == '__main__':
    generate_grooved_surface()
