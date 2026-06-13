from __future__ import annotations

from html import escape


def smiles_to_svg(smiles: str) -> str:
    safe_smiles = escape(smiles)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="420" height="180" viewBox="0 0 420 180" role="img" aria-label="SMILES preview">
  <rect x="1" y="1" width="418" height="178" rx="16" fill="#111827" stroke="#334155" stroke-width="2" />
  <text x="24" y="42" fill="#e5e7eb" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">Structure</text>
  <text x="24" y="82" fill="#9ca3af" font-family="Consolas, monospace" font-size="14">SMILES</text>
  <text x="24" y="110" fill="#60a5fa" font-family="Consolas, monospace" font-size="16">{safe_smiles}</text>
  <text x="24" y="146" fill="#9ca3af" font-family="Segoe UI, Arial, sans-serif" font-size="12">Chemical rendering can be upgraded later with RDKit.</text>
</svg>"""