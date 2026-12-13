"""Apply the 4 maintainer review fixes for PR #151 (itnifl/MazeGame).
Run from the repository root:  python apply_review_fixes.py
Works with both LF and CRLF checkouts. Stops with an error if any text is not found."""
import sys, io

EDITS = []

def edit(path, old, new):
    EDITS.append((path, old, new))

# ---- Fix 1: wrong controller path + more precise files (project.status.md) ----
edit("project-status/project.status.md",
     "`maze-libgdx/src/main/java/main/game/maze/libgdx/GdxGameScreenController.java`,",
     "`maze-libgdx/src/main/java/main/game/maze/libgdx/controller/GdxGameScreenController.java`, "
     "`maze-libgdx/src/main/java/main/game/maze/libgdx/game/GdxEnemyRuntime.java`, "
     "`maze-common-backend/src/main/java/main/game/maze/game/runtime/EnemyDirectorService.java`,")

# ---- Fix 2: removed `maze` module (demo.md lines 58 and 82) ----
edit("demo.md",
     "run **Start Debugging** from the `maze` module.",
     "run **Launch MazeGame (JavaFX)**.")
edit("demo.md",
     "* Right click `App.java` in the `maze` module.",
     "* Right click `App.java` in the `maze-javafx-backend` module.")

# ---- Fix 3: PatrolHelper / TestPatrolMovementController removed (demo.md) ----
edit("demo.md",
"""* Helper and controller code (typical setup):

  * `maze/src/main/java/main/game/maze/config/PatrolHelper.java`
    will:

    * load the XMI patrol model
    * check basic structural rules
    * convert it into a runtime patrol definition

  * `maze/src/main/java/main/game/maze/ai/TestPatrolMovementController.java`
    demo harness that:

    * uses `PatrolHelper` to load the patrol model
    * steps through the patrol path using runtime behaviour classes
    * prints or visualises movement over time
""",
"""* Runtime patrol code (current layout):

  * `maze-common-frontend/src/main/java/main/game/maze/common/movement/PatrolMovementService.java`
    shared patrol movement logic

  * `maze-common-backend/src/main/java/main/game/maze/game/runtime/EnemyDirectorService.java`
    dispatches enemy movement, called from
    `maze-javafx-backend/src/main/java/main/game/maze/FxEnemyCoordinator.java` (JavaFX)
    and `maze-libgdx/src/main/java/main/game/maze/libgdx/game/GdxEnemyRuntime.java` (libGDX)
""")
edit("demo.md",
"""2\uff0eRun the patrol demo harness from your IDE:

* Main class: `TestPatrolMovementController`
  in `maze/src/main/java/main/game/maze/ai/`
""",
"""2\uff0eStart the game as described above and look for patrolling enemies:

* Patrol movement is computed by `PatrolMovementService` and dispatched by `EnemyDirectorService`.
""")
edit("demo.md",
"""3\uff0eObserve:

* The patrol model is loaded as an EMF object (for example a `PatrolBehavior` instance).
* `PatrolHelper` validates and transforms the model into runtime structures:

  * ensures there is at least one path
  * checks coordinates are within expected bounds
  * rejects obviously invalid structures via exceptions
* `PatrolMovementController` and related classes then step through the patrol:

  * position over time changes according to the model
  * you get a clear mapping from XMI \u2192 behaviour \u2192 movement
""",
"""3\uff0eObserve:

* Patrolling enemies follow their patrol path in the running game.
* `PatrolMovementService` (in `maze-common-frontend`) computes the movement.
* `EnemyDirectorService` (in `maze-common-backend`) dispatches it each tick, via `FxEnemyCoordinator` in JavaFX and `GdxEnemyRuntime` in libGDX.
""")
edit("demo.md",
"""4\uff0eOptional: show a validation failure

* Edit `patrol_behavior_example.xmi` to introduce an error (for example move a waypoint far outside the map or remove required elements).
* Re run `TestPatrolMovementController`.
* The helper or controller should fail clearly instead of running with nonsense data.

This demonstrates that the **behaviour model** is treated similarly to the opponent model:

* loaded as EMF,
* validated,
* and used as the source for runtime behaviour.
""",
"""This demonstrates that patrol behaviour runs through shared runtime services (`PatrolMovementService`, `EnemyDirectorService`) instead of a separate demo harness.
""")
edit("demo.md",
"""* Run `TestPatrolMovementController`.
* Explain:

  * the patrol path is defined in the EMF behaviour model,
  * a helper loads and validates it,
  * the controller moves a simulated enemy along that path using the same core logic the game will use once you integrate patrols into real enemies.
""",
"""* Start the game and watch a patrolling enemy.
* Explain:

  * the patrol path is defined in the EMF behaviour model,
  * `PatrolMovementService` moves patrolling enemies at runtime,
  * `EnemyDirectorService` dispatches the movement each tick (via `FxEnemyCoordinator` in JavaFX and `GdxEnemyRuntime` in libGDX).
""")

# ---- Fix 4: CollisionDamage location (missing-feature.md) ----
edit("docs/requirements-features/missing-feature.md",
"""- **Backend**: both (shared `CollisionDamage` lives in the JavaFX `maze`
  module; libGDX backend will reuse it once enemies are rendered there).""",
"""- **Backend**: both (shared `CollisionDamage` lives in `maze-common-backend`
  and is already used by the JavaFX and libGDX backends).""")

def main():
    cache = {}
    for path, old, new in EDITS:
        if path not in cache:
            with open(path, "rb") as f:
                raw = f.read().decode("utf-8")
            crlf = "\r\n" in raw
            cache[path] = [raw.replace("\r\n", "\n"), crlf]
        text = cache[path][0]
        n = text.count(old)
        if n != 1:
            print(f"ERROR: expected 1 match, found {n} in {path} for:\n{old[:120]!r}")
            sys.exit(1)
        cache[path][0] = text.replace(old, new)
    for path, (text, crlf) in cache.items():
        out = text.replace("\n", "\r\n") if crlf else text
        with open(path, "wb") as f:
            f.write(out.encode("utf-8"))
        print("updated", path)
    print("Done. Now run: git diff --stat")

main()
