"""Report which platform tools are missing. Read-only: it never installs, logs in or goes online.

Platform CLIs are only looked up, not run: douyin-interact-bridge-cli and interest-card-cli
update themselves on start.
"""

import argparse
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

WINDOWS = os.name == "nt"
WECHAT_DEVTOOLS = Path("/Applications/wechatwebdevtools.app")
SKILLS_ADD = "npx -y skills add {source} --skill {name} -g -a claude-code -a codex -y"
NPM_SKILLS = '"$(npm root -g)/{path}"'


def script(url):
    return f"irm {url}.ps1 | iex" if WINDOWS else f"curl -fsSL {url}.sh | bash"


TOY = script("https://boss.hdslb.com/toy-cli/toy/install")
DOUYIN_SITE = script("https://creator.douyin.com/doubridge/interact_bridge_cli/install") + "（命令和技能一起装）"

# (kind, name, purpose, how to install)
NODE = ("node", "node", "构建工程、装下面的命令", "从 https://nodejs.org 装 20.19 以上的 20 版，或 22.12 以上")
PLATFORMS = {
    "xhs": ("小红书小工具", [
        NODE,
        ("skill", "minitool-zip-builder", "检查 zip 是否合规",
         "没有安装命令。用户在创作服务平台的小工具上传页，完整复制第一步的改写口令发过来，按口令下载当前版本"),
        ("command", "redapp", "预览、送审、查状态", "npm i -g redskillhub-upload"),
        ("skill", "redapp-cli", "redapp 的用法", SKILLS_ADD.format(
            source=NPM_SKILLS.format(path="redskillhub-upload/skills"), name="redapp-cli") + "（先装 redapp）"),
    ]),
    "wechat": ("微信小游戏", [
        NODE,
        ("own-skill", "wechat-minigame-release", "包体预检、上传开发版", ""),
        ("wechat-devtools", "微信开发者工具", "导入预览、真机扫码",
         "从 https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html 下载"),
    ]),
    "toy": ("B站 Toy", [
        NODE,
        ("command", "toy", "预览、发布、看数据", TOY),
        ("skill", "toy", "toy 的用法和内容自检", SKILLS_ADD.format(source="bilibili/toy", name="toy")),
    ]),
    "taptap": ("TapTap H5", [
        NODE,
        ("command", "taptap-cli", "建游戏、上传、提审，官方技能已内嵌",
         "npm i -g @taptap/cli --registry=https://registry.npmjs.org/"),
    ]),
    "douyin-site": ("抖音小站", [
        ("command", "douyin-interact-bridge-cli", "起工程、校验、打包、上传", DOUYIN_SITE),
        ("skill", "douyin-interact-bridge-skill", "上面这个命令的用法", DOUYIN_SITE),
    ]),
    "douyin-card": ("抖音兴趣卡", [
        NODE,
        ("command", "interest-card-cli", "起工程、同步沙箱、送审", "npm i -g @open-dy/interest-card-cli"),
        ("skill", "douyin-interest-card-cli", "上面这个命令的用法", SKILLS_ADD.format(
            source=NPM_SKILLS.format(path="@open-dy/interest-card-cli/card-skills"),
            name="douyin-interest-card-cli") + "（先装 interest-card-cli）"),
    ]),
    "itch": ("itch.io", [
        ("command", "butler", "上传网页包", "按 https://itch.io/docs/butler/installing.html 装；不装也行，出好 zip 由用户在作品编辑页上传"),
        ("skill", "itch-publish", "butler 的用法", SKILLS_ADD.format(
            source="gamedev-skills/awesome-gamedev-agent-skills", name="itch-publish")),
    ]),
}


def check_command(name, install):
    if shutil.which(name):
        return "有", "", ""
    local = Path.home() / ".local/bin" / name
    if local.exists():
        return "提醒", f"装在 {local}，但不在 PATH 里", "把 ~/.local/bin 加进 PATH，或用完整路径运行"
    return "缺", "", install


def check_node(install):
    if not shutil.which("node"):
        return "缺", "当前 PATH 里没有。用 nvm 的话先确认它已加载，否则用 npm 装的命令也会一起报缺", install
    text = subprocess.run(["node", "--version"], capture_output=True, text=True, timeout=20).stdout.strip()
    match = re.match(r"v(\d+)\.(\d+)", text)
    major, minor = map(int, match.groups()) if match else (0, 0)
    if (major == 20 and minor >= 19) or (major == 22 and minor >= 12) or major > 22:
        return "有", text, ""
    return "缺", f"现在是 {text or '未知版本'}，版本不够", install


def link_claude(name):
    return f"mkdir -p ~/.claude/skills && ln -s ../../.agents/skills/{name} ~/.claude/skills/{name}"


def check_skill(name, install):
    home = Path.home()

    def seen(*roots):
        return any((home / root / name / "SKILL.md").is_file() for root in roots)

    shared, claude = seen(".agents/skills"), seen(".claude/skills")
    if claude and (shared or seen(".codex/skills")):
        return "有", "", ""
    if claude:
        return "提醒", "只有 Claude 能用，Codex 看不到", install
    if shared:
        return "提醒", "只有 Codex 能用，Claude 看不到", link_claude(name)
    return "缺", "", install


def own_skill_install(name):
    return f"和本 skill 在同一个安装包里。把安装包 skills 文件夹里的 {name} 复制到 ~/.claude/skills，用 Codex 的复制到 ~/.agents/skills"


def check(item):
    kind, name, _, install = item
    if kind == "node":
        return check_node(install)
    if kind == "command":
        return check_command(name, install)
    if kind == "wechat-devtools":
        if sys.platform != "darwin":
            return "提醒", "这个系统上查不了，请自己确认装没装", install
        return ("有", "", "") if WECHAT_DEVTOOLS.exists() else ("缺", "", install)
    return check_skill(name, own_skill_install(name) if kind == "own-skill" else install)


def main(argv=None):
    parser = argparse.ArgumentParser(description="只查这次要上的平台缺哪些工具，不安装任何东西")
    parser.add_argument("platforms", nargs="+", choices=PLATFORMS, metavar="平台",
                        help="、".join(f"{key}（{title}）" for key, (title, _) in PLATFORMS.items()))
    missing = set()
    for key in dict.fromkeys(parser.parse_args(argv).platforms):
        title, items = PLATFORMS[key]
        print(f"\n{title}")
        for item in items:
            kind, name, purpose, _ = item
            state, note, fix = check(item)
            label = f"{name} 技能" if kind.endswith("skill") else name
            print(f"  [{state}] {label}：{purpose}" + (f"（{note}）" if note else ""))
            if fix:
                print(f"        处理：{fix}")
            if state == "缺":
                missing.add((kind, name))
    print(f"\n缺 {len(missing)} 项。把处理办法给用户看，同意后才装。" if missing else "\n工具齐了。登录状态没有查，用到时由各平台技能确认。")
    return 1 if missing else 0


if __name__ == "__main__":
    raise SystemExit(main())
