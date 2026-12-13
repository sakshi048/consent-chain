"""Second round of review fixes for PR #151 (itnifl/MazeGame).
Run from the repository root:  python apply_review_fixes_2.py
Works with LF and CRLF checkouts; stops with an error if any text is not found exactly once."""
import sys

EDITS = []
def edit(path, old, new): EDITS.append((path, old, new))

# project.status.md row 5: PatrolHelper no longer exists
edit("project-status/project.status.md",
     "`DifficultyService.java`, `PatrolHelper.java`.",
     "`DifficultyService.java`, `PatrolMovementService.java`.")

# demo.md 4.1: list the unit test next to the runtime patrol code
edit("demo.md",
     "    and `maze-libgdx/src/main/java/main/game/maze/libgdx/game/GdxEnemyRuntime.java` (libGDX)\n",
     "    and `maze-libgdx/src/main/java/main/game/maze/libgdx/game/GdxEnemyRuntime.java` (libGDX)\n"
     "\n"
     "  * `maze-common-frontend/src/test/java/main/game/maze/common/movement/PatrolMovementServiceTest.java`\n"
     "    unit test for the shared patrol flow\n")

# demo.md 4.2 step 2: add the test to the demo
edit("demo.md",
     "* Patrol movement is computed by `PatrolMovementService` and dispatched by `EnemyDirectorService`.\n",
     "* Patrol movement is computed by `PatrolMovementService` and dispatched by `EnemyDirectorService`.\n"
     "* Run the unit test `PatrolMovementServiceTest` from your IDE "
     "(`maze-common-frontend/src/test/java/main/game/maze/common/movement/PatrolMovementServiceTest.java`). "
     "It covers shortest-path movement around a barrier, the five-second wander when no path exists, "
     "and the current target waypoint.\n")

# demo.md spoken script (section ~4 of the checklist)
edit("demo.md",
     "* Start the game and watch a patrolling enemy.\n",
     "* Start the game and watch a patrolling enemy, or run `PatrolMovementServiceTest`.\n")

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
    print("Done. Now run: git diff")
main()
