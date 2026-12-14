# 来源与使用说明

这是 Mirato 与 Astra6.3 的非官方三维重建练习。项目参照 [《流浪地球3》预告片《蚂蚁》](https://www.bilibili.com/video/BV16XChzJEDN/) 自 03:21 起的镜头制作。模型与动画由公开画面的单视角估计和补建得到。仓库未获片方背书，不包含片方工程、参考视频、成片、原声或配乐。

部分模型的表面色彩、服装标记、道具印字、证件图案与片名翻格字形取样自参考画面。印字和证件属于画面中的道具或美术元素。数字角色只用于场景还原。原作、人物形象、标识和其他第三方元素的权利归各自权利人。

本次公开未为整个项目另行指定开源许可或商业使用许可。如需转载、改编或商用，请先确认相关授权。下列第三方组件沿用各自的许可与声明。

## 第三方素材和组件

- 地表纹理使用 NASA Earth Observatory 的 [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) 地形图，2004 年 8 月，Reto Stöckli 等。用于 P25e 和 MOR 的地表着色。
- 部分人物面部几何使用 MediaPipe Face Mesh 0.10.21 的拓扑连接关系。连接关系转换成索引三角面后重新拟合，并补建头部、眼睑、鼻孔和嘴部。Copyright 2021 The MediaPipe Authors. 详见 [Apache License 2.0](viewer/LICENSE-MediaPipe.txt)。
- 交互查看器包含 Three.js r180 与 OrbitControls。Copyright © 2010–2025 three.js authors. 详见 [MIT License](viewer/Three-LICENSE.txt) 和 [组件说明](viewer/NOTICE.md)。

## About this release

This is an independent, unofficial 3D reconstruction study by Mirato and Astra6.3. It draws on the [trailer](https://www.bilibili.com/video/BV16XChzJEDN/) from 03:21 onward. Some surface colors, costume markings, prop graphics and title artwork were sampled from that reference. No original footage, soundtrack or studio production files are included. No affiliation or endorsement is implied.

No project-wide license or commercial permission has been granted by this publication. Third-party components retain their own terms and notices. Please check permissions before reuse.
