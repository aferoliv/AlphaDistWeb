from __future__ import annotations

import math
from typing import Any

from system_functions import alpha, build_system_function_values


def _to_subscript(value: int) -> str:
    table = str.maketrans("0123456789-", "₀₁₂₃₄₅₆₇₈₉₋")
    return str(value).translate(table)


def _alpha_terms(pka_values: list[float], ph: float) -> list[float]:
    return alpha(pka_values, ph)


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
        datasets.append(
            {
                "label": f"α{_to_subscript(species_index)}",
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


def calculate_single_ph(
    system: dict[str, Any],
    ph: float,
    concentration: float,
    pkw: float = 14.0,
) -> dict[str, Any]:
    """Calculate alpha fractions and effective charge for a specific pH."""
    function_values = build_system_function_values(
        system=system,
        ph=ph,
        concentration=concentration,
        pkw=pkw,
    )
    alpha_fractions = function_values["alpha"]

    # Calculate log of alpha fractions
    log_alpha_fractions = []
    for alpha in alpha_fractions:
        if alpha > 0:
            log_alpha_fractions.append(math.log10(alpha))
        else:
            log_alpha_fractions.append(float('-inf'))  # or None, depending on preference

    return {
        "ph": ph,
        "alpha_fractions": alpha_fractions,
        "log_alpha_fractions": log_alpha_fractions,
        "nbar": function_values["nbar"],
        "effective_charge": function_values["qef"],
        "water_concentration": function_values["wat"],
        "qef": function_values["qef"],
        "tau": function_values["tau"],
        "qquad": function_values["qquad"],
        "wat": function_values["wat"],
        "beta": function_values["beta"],
        "beta_system": function_values["beta_system"],
        "beta_wat": function_values["beta_wat"],
        "beta_total": function_values["beta_total"],
        "concentration": function_values["concentration"],
        "pkw": function_values["pkw"],
    }