#!/usr/bin/env python3
"""
Manual data import script.
Use this to rebuild the SQLite database from the configured source data file.

Usage:
    python import_data.py
"""

from __future__ import annotations

import sys
from pathlib import Path

# Add parent directory to path so we can import db module
sys.path.insert(0, str(Path(__file__).parent))

from db import _rebuild_database, _parse_source_rows, _db_path, _data_file_path


def main() -> None:
    data_path = _data_file_path()
    db_path = _db_path()

    print(f"Source file: {data_path}")
    print(f"Target database: {db_path}")

    if not data_path.exists():
        print(f"ERROR: Source file not found: {data_path}")
        sys.exit(1)

    print("\nParsing source data...")
    try:
        rows = _parse_source_rows()
        print(f"  Found {len(rows)} systems to import")
    except Exception as exc:
        print(f"ERROR during parsing: {exc}")
        sys.exit(1)

    print("\nRebuilding database...")
    try:
        _rebuild_database(db_path, rows)
        print(f"  Database created/updated successfully")
    except Exception as exc:
        print(f"ERROR during rebuild: {exc}")
        sys.exit(1)

    print("\nImport complete!")


if __name__ == "__main__":
    main()
