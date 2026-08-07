from __future__ import annotations

from html import escape

try:
  from rdkit import Chem
  from rdkit.Chem.Draw import rdMolDraw2D
except Exception:
  Chem = None
  rdMolDraw2D = None


def _fallback_svg(smiles: str, reason: str | None = None) -> str:
  safe_smiles = escape(smiles)
  reason_text = escape(reason) if reason else "RDKit indisponivel"
  return f"""<svg xmlns="http://www.w3.org/2000/svg" width="420" height="250" viewBox="0 0 420 250" role="img" aria-label="SMILES preview">
  <rect x="1" y="1" width="418" height="248" rx="16" fill="#111827" stroke="#334155" stroke-width="2" />
  <text x="24" y="42" fill="#e5e7eb" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">Structure</text>
  <text x="24" y="82" fill="#9ca3af" font-family="Consolas, monospace" font-size="14">SMILES</text>
  <text x="24" y="110" fill="#60a5fa" font-family="Consolas, monospace" font-size="16">{safe_smiles}</text>
  <text x="24" y="146" fill="#9ca3af" font-family="Segoe UI, Arial, sans-serif" font-size="12">{reason_text}</text>
</svg>"""


def smiles_to_svg(smiles: str) -> str:
  if not smiles:
    return _fallback_svg(smiles, "SMILES vazio")

  if Chem is None or rdMolDraw2D is None:
    return _fallback_svg(smiles, "RDKit nao instalado no backend")

  try:
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
      return _fallback_svg(smiles, "SMILES invalido")

    Chem.rdDepictor.Compute2DCoords(mol)
    drawer = rdMolDraw2D.MolDraw2DSVG(420, 320)
    options = drawer.drawOptions()
    options.clearBackground = False
    drawer.DrawMolecule(mol)
    drawer.FinishDrawing()
    return drawer.GetDrawingText()
  except Exception:
    return _fallback_svg(smiles, "Falha ao renderizar estrutura")