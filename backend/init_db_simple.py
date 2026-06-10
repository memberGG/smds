#!/usr/bin/env python3
"""
Database initialisation entry point.

This script delegates to ``app_simple.py``'s ``init_db()`` function, which
is the single source of truth for the prototype's schema and seed data.

Usage:
    python init_db_simple.py        # create DB + seed default users/staff/cameras
    python init_db_simple.py --reset  # delete the existing DB first, then seed

Default seeded accounts:
    Operator console : admin / admin123
                     : operator / operator123
    Staff (mobile)   : Staff IDs 1, 2, 3 (Alex Chan / Ben Lee / Chris Wong)
"""

from __future__ import annotations

import os
import sys


def main() -> int:
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)
    os.chdir(backend_dir)

    # Optional --reset flag: remove existing SQLite file before seeding
    if "--reset" in sys.argv:
        db_path = os.path.join(backend_dir, "instance", "smart_dispatch.db")
        if os.path.isfile(db_path):
            try:
                os.remove(db_path)
                print(f"[init_db] Removed existing database: {db_path}")
            except OSError as exc:
                print(f"[init_db] WARNING: could not remove DB file: {exc}")

    # Import the simple app and run its init routine
    try:
        from app_simple import init_db
    except Exception as exc:
        print(f"[init_db] FAILED to import app_simple: {exc}")
        return 1

    init_db()
    print("[init_db] Done.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
