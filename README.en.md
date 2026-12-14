# Ants · 3D asset library

**An unofficial reconstruction of *Ants*, a trailer for *The Wandering Earth 3*** · Mirato & Astra6.3 · [中文](README.md)

[**Explore in 3D**](https://miratoo.github.io/wandering-earth-3-blender-assets/) · [Illustrated index](ASSETS.md) · [All 24 GLBs · 77.6 MiB](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/Ants-GLB-v1.0.0.zip) · [Release files](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/tag/v1.0.0)

The scenes follow the [reference trailer](https://www.bilibili.com/video/BV16XChzJEDN/) from 03:21 onward. Select an image to examine a model in the browser. These stills were rendered from the published Blender projects.

| Summit station | Construction site | Earth |
| :---: | :---: | :---: |
| [![Station 03](previews/P25b.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=station) | [![Construction tower](previews/P25c.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=excavator#tower) | [![Earth and clouds](previews/P25e.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=cloud) |
| [P25b.blend](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25b.blend) | [P25c.blend](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25c.blend) | [P25e.blend](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25e.blend) |

## Formats

- **40 Blender projects** include [31 scenes and end titles](ASSETS.md#scenes) and [9 making-of studies](ASSETS.md#studies). All were reopened and test-rendered with Blender 4.5.17 LTS. They include cameras, materials, animation and packed textures. Each has a free camera named with “自由相机”. For the construction site, open P25c, go to frame 2158 and select a camera under Scene Properties. Use F12 to render.
- **24 static GLBs** contain 105 named groups with normals and vertex colors. They use normalized viewer coordinates. The two motion studies use a single reference frame. Use the Blender files for animation, full materials and scene scale. The [GLB bundle](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/Ants-GLB-v1.0.0.zip) includes checksums and notices.
- **Offline viewer** ships with the [repository ZIP](https://github.com/MiRaToo/wandering-earth-3-blender-assets/archive/refs/heads/main.zip). Extract the whole archive and open `index.html`. The Blender projects and GLBs are separate release downloads. Drag to orbit, right-drag to pan, scroll to zoom, double-click to focus and press **R** to reset. Try the [31-frame grasp](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=grasp) or [40-frame blink](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=blink). Press Space to play or pause. Add one to the viewer frame number for the corresponding Blender frame.

## Download selected files

Run from the repository root with Python 3.10 or later. The downloader uses the standard library, resumes partial transfers and verifies each file against [manifest.json](manifest.json).

```sh
python tools/download.py --list
python tools/download.py P25d MBG well
python tools/download.py --verify P25d MBG well
```

Use `scenes`, `studies`, `blender`, `glb` or `all` to select a group. The 40 Blender files total 1.75 GiB. Use `--output` to change the default `downloads/` folder. See [SHA256SUMS.txt](SHA256SUMS.txt) for manual checks. The [GLB exporter](tools/export_glb.py) can regenerate static models from the included viewer data.

## Attribution

Backs, occluded geometry and motion were inferred from a single view. Some prop graphics, colors, clothing details and end-title artwork were sampled from the reference. The original video, music, production files and final films are excluded. There is no project-wide license or grant of commercial rights. See [NOTICE.md](NOTICE.md) for sources and third-party terms.
