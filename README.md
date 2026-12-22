# Matchday 27 · 好友赛事中心

[打开赛事公示页](https://cris20070312-dev.github.io/fc27-matchday/)

访客直接查看。首次发布前显示示例。进入管理员入口，使用 GitHub 网页提交，或为本仓库创建仅授予 Contents 读写权限的短期细粒度令牌，直接发布。令牌仅在本页内存使用，不要发到聊天或提交入库。只有仓库写入者可以更新正式数据。

1. 新建赛事，选择赛制，按顺序添加球队和公开昵称，保存草稿。
2. 点选赛程中的对阵或截图录入。英文比分识别仅辅助填写，请核对主客顺序、比分和点球胜者。原图不上传。
3. 点击发布更新。网页提交模式需用复制的完整内容替换 main 分支 data.json 并提交，提交前核实版本未变化。提交后等待 Pages 更新。未发布的草稿刷新后丢失。
4. 数据为公开 JSON，历史版本也公开。仅使用可公开的昵称。手工更新时保留其他赛事，revision 加一，使用 engine.js 的 record 处理赛果。修改晋级者将清除受影响的后续场次。

## 资料与许可

俱乐部资料参考 [FUTZIP](https://futzip.com/fc27/teams)，Diamond Harbour 参考 [Transfermarkt](https://www.transfermarkt.com/diamond-harbour-football-club/datenfakten/verein/99661)。国家队参考 [FIFPlay](https://www.fifplay.com/fc-27-national-teams)，以 ESPN 国旗标识。名单为资料快照，游戏更新与授权差异可能导致出入。队名、徽标属于各权利人，本项目为非官方好友赛事工具。

[球场照片](https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1600&q=85) 来自 Unsplash。浏览器识别使用 [Tesseract.js](https://github.com/naptha/tesseract.js) 5.1.1、[core](https://github.com/naptha/tesseract.js-core) 和 [英文模型](https://github.com/tesseract-ocr/tessdata_fast)，Apache 2.0 许可见 LICENSE-OCR.txt。
