from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from db import get_systems, get_system_by_id, get_smiles_by_id, get_categories
from calc import alpha_datasets_for_system, calculate_single_ph
from structure import smiles_to_svg

app = FastAPI(title="AlphaDist API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # em produção, fixe o domínio
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AlphaRequest(BaseModel):
    system_id: str
    ph_min: float = 0.0
    ph_max: float = 14.0
    ph_points: int = 281
    lang: str = "pt"

class SinglePhRequest(BaseModel):
    system_id: str
    ph: float
    concentration: float = 0.0001
    pkw: float = 14.0
    lang: str = "pt"

@app.get("/api/categories")
def api_categories():
    return {"items": get_categories()}


@app.get("/api/systems")
def api_systems(category: str | None = None):
    items = get_systems(category=category)
    return {"items": items}

@app.get("/api/system/{system_id}")
def api_system(system_id: str):
    s = get_system_by_id(system_id)
    if not s:
        raise HTTPException(404, "system not found")
    return s

@app.post("/api/calc/alpha")
def api_calc_alpha(req: AlphaRequest):
    s = get_system_by_id(req.system_id)
    if not s:
        raise HTTPException(404, "system not found")

    datasets, table_rows = alpha_datasets_for_system(
        system=s,
        ph_min=req.ph_min,
        ph_max=req.ph_max,
        ph_points=req.ph_points,
        lang=req.lang,
    )
    return {"datasets": datasets, "table_rows": table_rows}

@app.post("/api/calc/single-ph")
def api_calc_single_ph(req: SinglePhRequest):
    s = get_system_by_id(req.system_id)
    if not s:
        raise HTTPException(404, "system not found")

    result = calculate_single_ph(
        system=s,
        ph=req.ph,
        concentration=req.concentration,
        pkw=req.pkw,
    )
    return result

@app.get("/api/structure/{system_id}", response_class=PlainTextResponse)
def api_structure(system_id: str):
    smiles = get_smiles_by_id(system_id)
    if not smiles:
        raise HTTPException(404, "no smiles")
    svg = smiles_to_svg(smiles)
    return svg