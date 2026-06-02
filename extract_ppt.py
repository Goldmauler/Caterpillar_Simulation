import zipfile, os, re

os.makedirs('ppt_media', exist_ok=True)
with zipfile.ZipFile(r'Phanovex_Predictive_Mining_Intelligence.pptx.pptx', 'r') as z:
    for name in z.namelist():
        if 'media' in name.lower() or 'image' in name.lower():
            print(f'{name} ({z.getinfo(name).file_size} bytes)')
            z.extract(name, 'ppt_media')
        elif 'theme' in name.lower():
            print(f'THEME: {name}')
            data = z.read(name).decode('utf-8', errors='ignore')
            colors = re.findall(r'srgbClr val="([A-Fa-f0-9]{6})"', data)
            if colors:
                unique = list(set(colors))
                print(f'  Theme colors: {unique}')
        elif name.startswith('ppt/slides/slide') and name.endswith('.xml'):
            data = z.read(name).decode('utf-8', errors='ignore')
            colors = re.findall(r'srgbClr val="([A-Fa-f0-9]{6})"', data)
            if colors:
                unique = list(set(colors))
                print(f'  {name} colors: {unique}')
    # List all files
    print("\n--- ALL FILES ---")
    for name in z.namelist():
        print(f'  {name} ({z.getinfo(name).file_size})')
