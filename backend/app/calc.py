from __future__ import annotations

import math
from typing import Any


def _alpha_terms(pka_values: list[float], ph: float) -> list[float]:
    terms = [1.0]
    cumulative = 0.0

    for index, pka in enumerate(pka_values, start=1):
        cumulative += pka
        terms.append(math.pow(10.0, index * ph - cumulative))

    total = sum(terms)
    if total == 0:
        return [0.0 for _ in terms]

    return [term / total for term in terms]


def alpha_datasets_for_system(
    system: dict[str, Any],
    ph_min: float,
    ph_max: float,
    ph_points: int,
    lang: str,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    pka_values = sorted(float(value) for value in system.get("pka_values", []))
    charge = int(system.get("charge", 0))
    point_count = max(int(ph_points), 2)
    step = (ph_max - ph_min) / (point_count - 1)

    ph_values = [ph_min + (step * index) for index in range(point_count)]
    label_prefix = "Espécie" if lang.lower().startswith("pt") else "Species"

    series: list[list[dict[str, float]]] = [
        [] for _ in range(len(pka_values) + 1)
    ]

    for ph in ph_values:
        fractions = _alpha_terms(pka_values, ph)
        for species_index, fraction in enumerate(fractions):
            series[species_index].append({"x": ph, "y": fraction})

    palette = [
        "#2563eb",
        "#16a34a",
        "#dc2626",
        "#7c3aed",
        "#ea580c",
        "#0891b2",
        "#db2777",
        "#4f46e5",
        "#65a30d",
    ]

    datasets: list[dict[str, Any]] = []
    for species_index, points in enumerate(series):
        species_charge = charge - species_index
        datasets.append(
            {
                "label": f"{label_prefix} {species_index} (z={species_charge:+d})",
                "data": points,
                "borderColor": palette[species_index % len(palette)],
                "backgroundColor": palette[species_index % len(palette)],
                "fill": False,
                "tension": 0.2,
            }
        )

    table_rows: list[dict[str, Any]] = [
        {
            "name": "charge",
            "value": charge,
            "format": "0",
            "note": "starting charge",
        },
        {
            "name": "sites",
            "value": int(system.get("site_count", 0)),
            "format": "0",
            "note": "number of dissociation steps",
        },
    ]

    for index, value in enumerate(pka_values, start=1):
        table_rows.append(
            {
                "name": f"pK{index}",
                "value": value,
                "format": "0.000",
                "note": f"step {index}",
            }
        )

    return datasets, table_rows