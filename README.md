# 蚂蚁 · 三维数字资产

**Mirato & Astra6.3**　·　《流浪地球3》预告片《蚂蚁》后半段的非官方三维重建练习

[下载离线模型库](https://github.com/MiRaToo/wandering-earth-3-blender-assets/archive/refs/heads/main.zip)　·　[查看器操作](viewer/README.md)　·　[来源与使用说明](NOTICE.md)

| 03 号雪站 | 雪地车队 | 极冠与光丝 |
| --- | --- | --- |
| ![雪站](viewer/thumbs/station.jpg) | ![车队](viewer/thumbs/convoy.jpg) | ![极冠](viewer/thumbs/aurora.jpg) |

下载后完整解压，双击 `index.html`。选中模型后可拖动旋转、单独查看零件、切换白模与线框。「双手提领」和「迎风眨眼」还可以逐帧播放。24 个模型共分成 105 个部件组。

## 用其他三维软件打开

使用 Python 3.10 或更新版本与 NumPy，以查看器网格为输入生成 24 份静态 GLB。

```sh
python -m pip install "numpy>=1.24"
python tools/export_glb.py viewer/models models
python tools/export_glb.py viewer/models models --verify-only
```

这里的 GLB 使用查看器的归一化比例与部件分色，动作模型取参考帧。人物表情、背面和遮挡区域由单机位估计。参考画面、道具图样和第三方组件的来源详见[使用说明](NOTICE.md)。
