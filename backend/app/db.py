from __future__ import annotations

import csv
import os
import sqlite3
from pathlib import Path
from typing import Any


DEFAULT_DATA_FILE = "Bronsted_smiles.csv"
DEFAULT_DB_FILE = "alphadist.sqlite"
PKA_FIELD_NAMES = tuple(f"pK{index}" for index in range(1, 9))


def _workspace_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _data_file_path() -> Path:
    data_file = os.environ.get("DATA_FILE")
    if data_file:
        return Path(data_file)
    return _workspace_root() / "data" / DEFAULT_DATA_FILE


def _db_path() -> Path:
    db_file = os.environ.get("DB_PATH")
    if db_file:
        return Path(db_file)
    return _workspace_root() / "data" / DEFAULT_DB_FILE


def _read_text_with_fallbacks(path: Path) -> str:
    encodings = ("utf-8-sig", "cp1252", "latin-1")
    last_error: UnicodeDecodeError | None = None

    for encoding in encodings:
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError as exc:
            last_error = exc

    if last_error is not None:
        raise last_error
    return path.read_text(encoding="latin-1")


def _parse_number(value: str | None) -> float | None:
    if value is None:
        return None

    cleaned = value.strip()
    if not cleaned:
        return None

    try:
        return float(cleaned.replace(",", "."))
    except ValueError:
        return None


def _collect_pka_values(values: list[str | None]) -> list[float]:
    pka_values: list[float] = []
    for value in values:
        number = _parse_number(value)
        if number is not None:
            pka_values.append(number)
    return pka_values


def _parse_csv_source_rows(data_file: Path) -> list[dict[str, Any]]:
    text = _read_text_with_fallbacks(data_file)
    reader = csv.DictReader(text.splitlines(), delimiter=";")

    parsed: list[dict[str, Any]] = []
    for raw_row in reader:
        if not raw_row:
            continue

        system_id = (raw_row.get("system") or "").strip() or (raw_row.get("sistema") or "").strip()
        if not system_id:
            continue

        label = (raw_row.get("sistema") or "").strip() or system_id.replace("_", " ")
        category = (raw_row.get("categoria") or raw_row.get("category") or "").strip() or None
        charge = int(_parse_number(raw_row.get("carga_máxima")) or 0)
        pka_values = _collect_pka_values([raw_row.get(field_name) for field_name in PKA_FIELD_NAMES])
        smiles = (raw_row.get("smiles_string") or "").strip() or None

        references = []
        for field_name in ("ref1", "ref2"):
            value = (raw_row.get(field_name) or "").strip()
            if value:
                references.append(value)

        parsed.append(
            {
                "system_id": system_id,
                "label": label,
                "category": category,
                "charge": charge,
                "site_count": len(pka_values),
                "ref": " | ".join(references),
                "smiles": smiles,
                "pka_values": pka_values,
            }
        )

    return parsed


def _parse_source_rows() -> list[dict[str, Any]]:
    data_file = _data_file_path()
    if not data_file.exists():
        raise FileNotFoundError(f"data file not found: {data_file}")

    return _parse_csv_source_rows(data_file)


def _schema_sql() -> str:
    return """
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS systems (
        system_id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        charge INTEGER NOT NULL,
        site_count INTEGER NOT NULL,
        ref TEXT,
        smiles TEXT
    );

    CREATE TABLE IF NOT EXISTS system_pkas (
        system_id TEXT NOT NULL,
        pka_index INTEGER NOT NULL,
        value REAL NOT NULL,
        PRIMARY KEY (system_id, pka_index)
    );
    """


def _needs_rebuild(db_path: Path, data_path: Path) -> bool:
    if not db_path.exists():
        return True
    if not data_path.exists():
        return False
    return data_path.stat().st_mtime > db_path.stat().st_mtime


def _has_required_tables(db_path: Path) -> bool:
    if not db_path.exists():
        return False

    with sqlite3.connect(db_path) as conn:
        rows = conn.execute(
            """
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
            """
        ).fetchall()

    table_names = {row[0] for row in rows}
    return {"systems", "system_pkas"}.issubset(table_names)


def _rebuild_database(db_path: Path, rows: list[dict[str, Any]]) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(db_path) as conn:
        conn.execute("DROP TABLE IF EXISTS system_pkas")
        conn.execute("DROP TABLE IF EXISTS systems")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS systems (
                system_id TEXT PRIMARY KEY,
                label TEXT NOT NULL,
                category TEXT,
                charge INTEGER NOT NULL,
                site_count INTEGER NOT NULL,
                ref TEXT,
                smiles TEXT
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS system_pkas (
                system_id TEXT NOT NULL,
                pka_index INTEGER NOT NULL,
                value REAL NOT NULL,
                PRIMARY KEY (system_id, pka_index)
            )
            """
        )

        for row in rows:
            conn.execute(
                """
                INSERT INTO systems (system_id, label, category, charge, site_count, ref, smiles)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    row["system_id"],
                    row["label"],
                    row["category"],
                    row["charge"],
                    row["site_count"],
                    row["ref"],
                    row["smiles"],
                ),
            )

            for index, value in enumerate(sorted(row["pka_values"]), start=1):
                conn.execute(
                    """
                    INSERT INTO system_pkas (system_id, pka_index, value)
                    VALUES (?, ?, ?)
                    """,
                    (row["system_id"], index, value),
                )

        conn.commit()


def _has_category_column(db_path: Path) -> bool:
    if not db_path.exists():
        return False
    with sqlite3.connect(db_path) as conn:
        cols = conn.execute("PRAGMA table_info(systems)").fetchall()
    return any(col[1] == "category" for col in cols)


def _ensure_database() -> Path:
    db_path = _db_path()
    data_path = _data_file_path()

    if _needs_rebuild(db_path, data_path) or not _has_required_tables(db_path) or not _has_category_column(db_path):
        _rebuild_database(db_path, _parse_source_rows())

    return db_path


def _fetch_all(query: str, params: tuple[Any, ...] = ()) -> list[sqlite3.Row]:
    db_path = _ensure_database()
    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        return list(conn.execute(query, params))


def get_categories() -> list[dict[str, Any]]:
    rows = _fetch_all(
        """
        SELECT DISTINCT category
        FROM systems
        WHERE category IS NOT NULL AND category != ''
        ORDER BY lower(category)
        """
    )
    return [{"id": row["category"], "label": row["category"]} for row in rows]


def get_systems(category: str | None = None) -> list[dict[str, Any]]:
    base_query = """
        SELECT
            s.system_id,
            s.label,
            s.charge,
            s.site_count,
            s.ref,
            COUNT(p.value) AS pka_count
        FROM systems s
        LEFT JOIN system_pkas p ON p.system_id = s.system_id
        {where}
        GROUP BY s.system_id, s.label, s.charge, s.site_count, s.ref
        ORDER BY lower(s.label), s.system_id
    """
    if category:
        rows = _fetch_all(base_query.format(where="WHERE s.category = ?"), (category,))
    else:
        rows = _fetch_all(base_query.format(where=""))

    return [
        {
            "id": row["system_id"],
            "label": row["label"],
        }
        for row in rows
    ]


def get_system_by_id(system_id: str) -> dict[str, Any] | None:
    rows = _fetch_all(
        """
        SELECT system_id, label, charge, site_count, ref, smiles
        FROM systems
        WHERE system_id = ?
        """,
        (system_id,),
    )

    if not rows:
        return None

    row = rows[0]
    pka_rows = _fetch_all(
        """
        SELECT pka_index, value
        FROM system_pkas
        WHERE system_id = ?
        ORDER BY pka_index ASC
        """,
        (system_id,),
    )

    return {
        "id": row["system_id"],
        "label": row["label"],
        "charge": row["charge"],
        "site_count": row["site_count"],
        "ref": row["ref"],
        "smiles": row["smiles"],
        "pka_values": [pka_row["value"] for pka_row in pka_rows],
    }


def get_smiles_by_id(system_id: str) -> str | None:
    rows = _fetch_all(
        """
        SELECT smiles
        FROM systems
        WHERE system_id = ?
        """,
        (system_id,),
    )

    if not rows:
        return None

    return rows[0]["smiles"]