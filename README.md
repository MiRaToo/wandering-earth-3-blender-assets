# 蚂蚁 · 三维资产库

**《流浪地球3》预告片《蚂蚁》｜非官方三维重建**　·　Mirato & Astra6.3　·　[English](README.en.md)

[**打开交互资产库**](https://miratoo.github.io/wandering-earth-3-blender-assets/)　·　[图文目录](ASSETS.md)　·　[下载 24 个 GLB 模型 · 77.6 MiB](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/Ants-GLB-v1.0.0.zip)　·　[全部发布文件](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/tag/v1.0.0)

从[预告片](https://www.bilibili.com/video/BV16XChzJEDN/)的 03:21 开始，我们把雪地、人物、施工区和地球等镜头重建成可换机位的三维场景。下面一排是公开工程的实际渲染。点图可在浏览器里转动对应模型，拆看内部结构。

| 03 号雪站 | 环形井壁 | 极冠与光丝 |
| :---: | :---: | :---: |
| [![雪站与远处的塔架](previews/P25b.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=station) | [![俯视环形井](previews/P25d.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=well) | [![地球极冠](previews/P25e.jpg)](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=aurora) |
| [雪站工程 · P25b](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25b.blend) | [井壁工程 · P25d](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25d.blend) | [地球工程 · P25e](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25e.blend) |

## 选择资产

| 想做什么 | 从这里开始 |
| --- | --- |
| 在线拆看模型 | [24 个模型、105 个部件组](https://miratoo.github.io/wandering-earth-3-blender-assets/)。拖动旋转，双击聚焦，切换白模或线框。试试[施工塔架侧面](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=excavator#tower)、[停车区全景](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=convoy#yard)和[逐帧眨眼](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=blink)。 |
| 改机位、材质或动画 | [31 份正片工程](ASSETS.md#scenes)，按分镜独立保存。首镜采用独立材质版，含 7 台相机。 |
| 研究制作过程 | [9 份演示工程](ASSETS.md#studies)，包括遮挡与景深、表情、输送廊组装、井壁合拢和地表点亮。 |
| 导入其他软件 | [24 份独立 GLB](ASSETS.md#models)，可单个下载或[整包下载](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/Ants-GLB-v1.0.0.zip)。每个部件组可单独选择，保留法线和顶点色。 |
| 断网浏览 | [下载离线资产库和源码](https://github.com/MiRaToo/wandering-earth-3-blender-assets/archive/refs/heads/main.zip)，完整解压后双击根目录的 `index.html`。[查看器操作说明](viewer/README.md) |

GitHub 的 **Download ZIP** 包含查看器、预览网格、工程预览图和工具。可编辑的 `.blend` 和通用的 `.glb` 单独存放在 [Releases](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/tag/v1.0.0)，按需下载即可。

## 换个机位

1. 下载 [P25c 工地](https://github.com/MiRaToo/wandering-earth-3-blender-assets/releases/download/v1.0.0/P25c.blend)，用 Blender 4.5 LTS 打开，定位到第 **2158** 帧。工程已内嵌贴图。
2. 在大纲视图中选择「02 · 转运廊斜上方」，鼠标移到三维视图，按 **Ctrl + 小键盘 0** 切换活动相机。也可以在场景属性的相机栏选择它。
3. 要自行构图，改选「00 · 自由相机」，用 **G** 移动、**R** 旋转。按 **F12** 渲染当前帧。另存一份工程即可保留新机位。

正片与制作演示使用各自的 24 fps 时间轴。模型查看器中的 F 编号从 0 起算，F1560 对应 Blender 第 1561 帧。正片工程号沿用制作时的编号。P25a–P25e 是一次连续升空的五段，P27 为翻格片尾，P32 为新增的白底重建署名。

<a id="batch"></a>

## 批量下载

在仓库根目录运行以下命令。下载器使用 Python 3.10 或以上版本的标准库，默认写入 `downloads/`。每份文件都会核对大小和 SHA-256。中断后重复执行同一命令即可续传。

```sh
python tools/download.py --list
python tools/download.py P25d MBG well
python tools/download.py --verify P25d MBG well
```

用 `scenes`、`studies`、`blender`、`glb` 或 `all` 替换编号，可分别获取正片工程、演示工程、全部工程、全部静态模型或两种格式的全部 64 份文件。40 份 Blender 工程合计约 1.75 GiB。可用 `--output` 指定保存目录。

- [文件清单](manifest.json) 记录项目编号、帧区间、预览图、字节数和下载地址。[校验清单](SHA256SUMS.txt) 包含每份工程和模型及 GLB 合集的摘要。
- [查看器源码](viewer/src) 支持离线加载。动作预览包括 31 帧的[双手提领](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=grasp)和 40 帧的[迎风眨眼](https://miratoo.github.io/wandering-earth-3-blender-assets/viewer/index.html?id=blink)。

<details>
<summary>从查看器网格重新导出 GLB 并验证</summary>

```sh
python -m pip install "numpy>=1.24"
python tools/export_glb.py viewer/models models
python tools/export_glb.py viewer/models models --verify-only
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/check_glb_blender.py -- models
```

查看器共有 3,408,626 个三角面。GLB 导出时剔除了量化后面积为零的面，保留 3,405,453 个三角面。全部 24 个 GLB 已在 Blender 中逐个验证导入。

</details>

## 来源与限制

浏览器模型和 GLB 使用归一化比例与部件分色。GLB 中的动作取静态参考帧。完整的场景比例、材质、动画和灯光保存在 Blender 工程中。40 份工程均经 Blender 4.5.17 LTS 重新打开和抽帧渲染。预览图为低采样试渲，成片中的后期合成效果可能有差异。

本项目依据单机位画面推算空间、动作和遮挡面。部分色彩、服饰标记、道具证件和片尾字形取样自参考片。未附片方工程、原视频、成片、原声或配乐。公开下载未附带项目整体的开源或商业使用许可。第三方组件与素材说明见 [NOTICE.md](NOTICE.md)。
