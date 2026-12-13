"""Round 3 for PR #151 (itnifl/MazeGame): maintainer's answers from issue #148.
Run from the repository root:  python apply_review_fixes_3.py
Works with LF and CRLF checkouts; stops with an error if any text is not found exactly once."""
import sys

EDITS = []
def edit(path, old, new): EDITS.append((path, old, new))

NEW = "maze-common-backend/src/main/resources/xmi/difficulties/difficulties.xmi"

# freemarker.readme.md: the missing link target (maintainer: use difficulties.xmi)
edit("freemarker.readme.md",
     "[`models/DifficultyGameData.xmi`](./models/DifficultyGameData.xmi)",
     f"[`{NEW}`](./{NEW})")
edit("freemarker.readme.md",
     "for example `models/DifficultyGameData.xmi`\n",
     f"for example `{NEW}`\n")

# demo.md section 4: patrol XMI / PatrolBehavior are not part of the production patrol path
edit("demo.md",
     "This part shows how a **behaviour model** (patrol definition) is:\n\n"
     "* loaded as EMF,\n* validated at a code level,\n* and used to drive patrol movement.\n",
     "This part shows the **behaviour model** (patrol definition) and how patrol movement currently works at runtime.\n\n"
     "Note: the EMF `PatrolBehavior` classes and `patrol_behavior_example.xmi` still exist, but they are not part of "
     "the current production patrol-movement path. Patrol movement is implemented by the shared `PatrolMovementService` "
     "in `maze-common-frontend`, which is used by both JavaFX and libGDX.\n")
edit("demo.md",
     "1\uff0eOpen `patrol_behavior_example.xmi`:\n",
     "1\uff0eOpen `patrol_behavior_example.xmi` (a sample model; not part of the current production patrol path):\n")
edit("demo.md",
     "    unit test for the shared patrol flow\n",
     "    unit test for the shared patrol flow (the frontend integration tests also cover it)\n")
edit("demo.md",
     "and briefly show the patrol definition.\n",
     "and briefly show the patrol definition (sample only; not used by the production patrol path).\n")
edit("demo.md",
     "  * the patrol path is defined in the EMF behaviour model,\n",
     "  * `patrol_behavior_example.xmi` and the EMF `PatrolBehavior` classes still exist, but are not part of the current production patrol-movement path,\n")

def main():
    cache = {}
    for path, old, new in EDITS:
        if path not in cache:
            raw = open(path, "rb").read().decode("utf-8")
            cache[path] = [raw.replace("\r\n", "\n"), "\r\n" in raw]
        n = cache[path][0].count(old)
        if n != 1:
            print(f"ERROR: expected 1 match, found {n} in {path} for:\n{old[:100]!r}")
            sys.exit(1)
        cache[path][0] = cache[path][0].replace(old, new)
    for path, (text, crlf) in cache.items():
        open(path, "wb").write((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))
        print("updated", path)
    print("Done. Now run: python tools\\check-markdown-links.py  and  git diff")
main()
