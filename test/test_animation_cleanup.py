# -*- coding: utf-8 -*-
"""C14 清理门禁（spec docs/specs/2026-12-02-page-animation-polish.md C14）

用法: python -X utf8 test/test_animation_cleanup.py
前置：Step 9 已删除临时文件（tmp/ 不残留）。
Step 4 阶段 tmp/ 尚未清理 → SKIP（退出码 2），不得假绿。
"""
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TMP = os.path.join(ROOT, "tmp")


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    if not os.path.isdir(TMP):
        print("  \u2713 test_c14_cleanup  PASS（tmp/ 不存在）")
        print("通过: 1   失败: 0   SKIP: 0")
        return 0
    entries = sorted(os.listdir(TMP))
    print("  ~ test_c14_cleanup  SKIP  原因: Step 9 未执行，tmp/ 仍存在（%d 项：%s）" % (len(entries), "、".join(entries[:12])))
    print("通过: 0   失败: 0   SKIP: 1")
    return 2


if __name__ == "__main__":
    sys.exit(main())
