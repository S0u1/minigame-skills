# OpenGame 玩法模板索引

[索引](opengame-templates.json)收录了 OpenGame 固定提交 `d0421e2ca4a484c2b5597f6c7e085e9a1dc92333`（2026-12-25，2026-12-27 更新）下的 475 个玩法模板，比上一版多 97 个，没有删掉的。这个索引用于找玩法参考。正式工程用本 skill 的骨架。

- **第 1 步定参考。** 按类型、屏幕方向和操作方式找相近模板，读规则和数值，和 [research.md](research.md) 的参考游戏摘要一起写进设计稿，注明模板 ID 和所用参数。
- **第 4 步试手感。** 可在独立目录改一份授权适用的相近模板，做成可丢弃原型，开局域网地址让用户扫码试核心动作。优先选能用自制占位素材验证的模板。
- **第 6 步正式开发。** 按确认的规则在 `src/core/` 用 TypeScript 重写。正式工程不复制模板代码、名字、美术、封面、音频和关卡。

## 怎么查

```bash
python3 <本 skill 目录>/scripts/opengame_templates.py search --genre puzzle --orientation portrait
python3 <本 skill 目录>/scripts/opengame_templates.py search --q '堆叠 拖动'
```

搜索直接读索引。`--genre` 匹配原始 `genre` 或上游更细的 `genreId`，例如上游有的模板同时属于 `casual` 和 `puzzle`。`--q` 查中英文标题、介绍、操作和标签，用空格分隔的词都要命中。结果依次显示 ID、中文名、类型、方向、操作和本地路径。路径按默认检出目录拼出，检出到其他位置时用 `search --dir` 指定仓库根目录。

```bash
python3 <本 skill 目录>/scripts/opengame_templates.py sync
python3 <本 skill 目录>/scripts/opengame_templates.py index
```

`sync` 默认把 `templates/games` 稀疏检出到 `~/.cache/minigame-multiplatform/opengame`，跳过 Git LFS 素材。仅检索时无需同步，试跑时缺素材就用自制占位素材。已有目录只校验提交。用本地仓库离线同步时，把仓库绝对路径传给 `sync --repo`。已有固定版本副本时，可把其中 `templates/games` 的绝对路径传给 `index --src`。

需要更新时，先修改 [脚本](../scripts/opengame_templates.py) 里的完整提交号，再 `sync --dir` 到一个新目录，用 `index --src` 指向新目录里的 `templates/games`，同时更新本页的版本记录。

## 使用边界

- 借规则，不借皮。商业游戏名不能用作新游戏名。概念和手感参考用通用规则，选自己的题材、角色、美术和关卡。
- 新版里 435 个模板带可读的源码 `src/`，并用 `provenance.json` 逐个文件写了来源和许可。借规则时可以直接读源码里的数值；要用到某个素材，先查这份清单里它那一行，那是对方自己的声明，不是我们核过的。
- 模板质量未逐个验证。索引中的 `license_field` 表示元数据出现 `license` 或 `source` 字段，当前版本仅有 3 条 `source`，字段存在本身不代表已授权。仓库采用 Apache-2.0，第三方素材各自适用原授权。 [OpenGame 固定版本许可证](https://github.com/nexu-io/opengame/blob/d0421e2ca4a484c2b5597f6c7e085e9a1dc92333/LICENSE)
