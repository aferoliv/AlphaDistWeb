from __future__ import annotations

import math
from typing import Any


DEFAULT_PKW = 14.0


def normalize_pka_values(pka_values: list[float] | tuple[float, ...] | None) -> list[float]:
    if not pka_values:
        return []
    return sorted(float(value) for value in pka_values)


def alpha(pka_values: list[float] | tuple[float, ...], ph: float) -> list[float]:
    normalized_pka = normalize_pka_values(pka_values)
    terms = [1.0]
    cumulative = 0.0

    for index, pka in enumerate(normalized_pka, start=1):
        cumulative += pka
        terms.append(math.pow(10.0, index * ph - cumulative))

    total = sum(terms)
    if total == 0:
        return [0.0 for _ in terms]

    return [term / total for term in terms]


def species_charges(max_charge: float, species_count: int) -> list[float]:
    return [float(max_charge) - index for index in range(species_count)]


def qef(max_charge: float, alpha_values: list[float]) -> float:
    charges = species_charges(max_charge, len(alpha_values))
    return sum(charge * fraction for charge, fraction in zip(charges, alpha_values))


def qquad(max_charge: float, alpha_values: list[float]) -> float:
    charges = species_charges(max_charge, len(alpha_values))
    return sum((charge ** 2) * fraction for charge, fraction in zip(charges, alpha_values))


def wat(ph: float, pkw: float = DEFAULT_PKW) -> float:
    return math.pow(10.0, -ph) - math.pow(10.0, ph - pkw)


def tau(wat_value: float, qef_value: float, concentration: float) -> float:
    return wat_value + (qef_value * concentration)


def build_system_function_values(
    system: dict[str, Any],
    ph: float,
    concentration: float,
    pkw: float = DEFAULT_PKW,
) -> dict[str, Any]:
    pka_values = normalize_pka_values(system.get("pka_values", []))
    max_charge = float(system.get("charge", 0))
    alpha_values = alpha(pka_values, ph)
    qef_value = qef(max_charge, alpha_values)
    wat_value = wat(ph=ph, pkw=pkw)

    return {
        "ph": ph,
        "max_charge": max_charge,
        "pka_values": pka_values,
        "concentration": concentration,
        "pkw": pkw,
        "alpha": alpha_values,
        "qef": qef_value,
        "qquad": qquad(max_charge, alpha_values),
        "tau": tau(wat_value=wat_value, qef_value=qef_value, concentration=concentration),
        "wat": wat_value,
    }