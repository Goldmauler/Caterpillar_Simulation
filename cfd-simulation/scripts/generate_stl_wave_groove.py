"""
STL Surface Generator: Cactus Grooves + Bone-Inspired Waves
=============================================================
Generates a 1m x 0.5m surface with:
1. Cactus-inspired V-grooves (directional micro-channels)
2. Bone-inspired sinusoidal undulations (prevents settling)

The combination creates a self-clearing surface that channels
material flow while preventing accumulation in groove valleys.

Output: wave_groove_surface.stl for use with snappyHexMesh
"""

import numpy as np
import os


def generate_wave_groove_surface():
    """Generate combined wave + groove surface STL."""

    # Surface dimensions
    Lx = 1.0       # Length (m)
    Ly = 0.5       # Width (m)

    # Groove parameters (cactus-inspired)
    groove_depth = 0.003    # 3mm depth
    groove_spacing = 0.008  # 8mm center-to-center
    direction_angle = 10.0  # Angled toward rear (degrees)

    # Wave parameters (bone-inspired, smooth sinusoidal)
    wave_amplitude = 0.0015   # 1.5mm amplitude
    wave_length_x = 0.030     # 30mm wavelength (longitudinal)
    wave_length_y = 0.050     # 50mm wavelength (lateral)

    # Mesh resolution
    nx = 500
    ny = 250

    x = np.linspace(0, Lx, nx)
    y = np.linspace(0, Ly, ny)
    X, Y = np.meshgrid(x, y)

    # 1. GROOVE PROFILE (cactus V-channels)
    theta = np.radians(direction_angle)
    groove_coord = X * np.sin(theta) + Y * np.cos(theta)

    period = groove_spacing
    phase = (groove_coord % period) / period

    Z_groove = np.where(phase < 0.5,
                        -groove_depth * (1 - 2 * phase),
                        -groove_depth * (2 * phase - 1))
    Z_groove = Z_groove + groove_depth

    # 2. WAVE PROFILE (bone-inspired sinusoidal undulations)
    # Smooth, no sharp edges - prevents material trapping
    Z_wave = wave_amplitude * np.sin(2 * np.pi * X / wave_length_x) * \
             np.cos(2 * np.pi * Y / wave_length_y)

    # 3. COMBINED SURFACE
    # Grooves ride on top of the wave undulations
    Z = Z_groove + Z_wave

    # Generate triangulated mesh
    triangles = []

    for i in range(ny - 1):
        for j in range(nx - 1):
            # Triangle 1
            v1 = [X[i, j], Y[i, j], Z[i, j]]
            v2 = [X[i, j+1], Y[i, j+1], Z[i, j+1]]
            v3 = [X[i+1, j], Y[i+1, j], Z[i+1, j]]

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

    # Write STL
    output_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)),
                              'case3-wave-groove', 'constant', 'triSurface')
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, 'wave_groove_surface.stl')

    write_binary_stl(filepath, triangles)
    print(f"Generated wave+groove surface: {filepath}")
    print(f"  Dimensions: {Lx}m x {Ly}m")
    print(f"  Groove depth: {groove_depth*1000}mm")
    print(f"  Groove spacing: {groove_spacing*1000}mm")
    print(f"  Wave amplitude: {wave_amplitude*1000}mm")
    print(f"  Wave length (x): {wave_length_x*1000}mm")
    print(f"  Wave length (y): {wave_length_y*1000}mm")
    print(f"  Triangles: {len(triangles)}")
    return filepath


def write_binary_stl(filepath, triangles):
    """Write triangles to binary STL file."""
    import struct

    with open(filepath, 'wb') as f:
        header = b'Binary STL - Wave+Groove Surface' + b'\0' * 48
        f.write(header[:80])
        f.write(struct.pack('<I', len(triangles)))

        for normal, v1, v2, v3 in triangles:
            f.write(struct.pack('<3f', *normal))
            f.write(struct.pack('<3f', *v1))
            f.write(struct.pack('<3f', *v2))
            f.write(struct.pack('<3f', *v3))
            f.write(struct.pack('<H', 0))


if __name__ == '__main__':
    generate_wave_groove_surface()
