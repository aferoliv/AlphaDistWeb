const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ? "http://localhost:8080"
  : ""; // se você hospedar junto, pode ficar vazio

let i18n = {};
let currentLang = "pt";
const DEFAULT_PKW = 14;
let chart = null;
let qefChart = null;
let tauChart = null;
let betaChart = null;
let logAlphaChart = null;
let latestAlphaDatasets = [];
let latestAxes = null;
let singlePhDebounceTimer = null;
let axisDebounceTimer = null;
let alphaDataDebounceTimer = null;
let structureRenderStatus = { mode: "unknown", reason: "" };
let structureZoomed = false;

const DEFAULT_AXES = {
  phMin: 1,
  phMax: 13,
  fracMin: 0,
  fracMax: 1,
};

const systemLibrary = window.AlphaDistSystemLibrary;

const el = (id) => document.getElementById(id);

async function loadI18n(lang){
  const res = await fetch(`i18n/${lang}.json?v=20260613`);
  i18n = await res.json();
  currentLang = lang;
  applyTexts();
}

function t(key){ return i18n[key] ?? key; }

function applyTexts(){
  el("applyAxisBtn").textContent = t("reset_axes");
  el("qefResetAxisBtn").textContent = t("reset_axes");
  el("tauResetAxisBtn").textContent = t("reset_axes");
  el("betaResetAxisBtn").textContent = t("reset_axes");
  el("logAlphaResetAxisBtn").textContent = t("reset_axes");
  el("chartTitle").textContent = t("chart_title");
  el("tableTitle").textContent = t("table_title");
  el("structureTitle").textContent = t("structure_title");
  el("qefChartTitle").textContent = t("qef_chart_title");
  el("tauChartTitle").textContent = t("tau_chart_title");
  el("betaChartTitle").textContent = t("beta_chart_title");
  el("logAlphaChartTitle").textContent = t("log_alpha_chart_title");
  el("legendHint").textContent = t("legend_hint");
  el("footerText").textContent = t("footer_text");
  el("phMinLabel").textContent = t("ph_min");
  el("phMaxLabel").textContent = t("ph_max");
  el("fracMinLabel").textContent = t("alpha_min");
  el("fracMaxLabel").textContent = t("alpha_max");
  el("singlePhLabel").textContent = t("single_ph_label");
  el("concentrationLabel").textContent = t("concentration_label");
  el("pkwLabel").textContent = t("pkw_label");
  el("qefMinLabel").textContent = t("qef_min");
  el("qefMaxLabel").textContent = t("qef_max");
  el("tauMinLabel").textContent = t("tau_min");
  el("tauMaxLabel").textContent = t("tau_max");
  el("betaMinLabel").textContent = t("beta_min");
  el("betaMaxLabel").textContent = t("beta_max");
  el("logAlphaMinLabel").textContent = t("log_alpha_min");
  el("logAlphaMaxLabel").textContent = t("log_alpha_max");
  el("qefPhMinLabel").textContent = t("ph_min");
  el("qefPhMaxLabel").textContent = t("ph_max");
  el("tauPhMinLabel").textContent = t("ph_min");
  el("tauPhMaxLabel").textContent = t("ph_max");
  el("betaPhMinLabel").textContent = t("ph_min");
  el("betaPhMaxLabel").textContent = t("ph_max");
  el("logAlphaPhMinLabel").textContent = t("ph_min");
  el("logAlphaPhMaxLabel").textContent = t("ph_max");
  el("exportTitle").textContent = t("export_title");
  el("exportFileNameLabel").textContent = t("export_filename");
  el("exportXlsxBtn").textContent = t("export_button");
  el("exportHint").textContent = t("export_hint");

  el("thName").textContent = t("th_name");
  el("thValue").textContent = t("th_value");

  // update placeholder options if still empty
  const catSel = el("categorySelect");
  if(catSel.options.length === 1 && catSel.options[0].value === "")
    catSel.options[0].textContent = t("category_all");
  const sysSel = el("systemSelect");
  if(sysSel.options.length === 1 && sysSel.options[0].value === "")
    sysSel.options[0].textContent = t("system_placeholder");

  updateStructureZoomButton();
  updateStructureHint();
}

function updateStructureZoomButton(){
  const zoomBtn = el("structureZoomBtn");
  if (!zoomBtn) return;
  zoomBtn.textContent = structureZoomed ? t("structure_zoom_out") : t("structure_zoom_in");
}

function toggleStructureZoom(){
  structureZoomed = !structureZoomed;
  const structureBox = el("structureBox");
  if (structureBox) {
    structureBox.classList.toggle("zoomed", structureZoomed);
  }
  updateStructureZoomButton();
}

function detectStructureStatus(svgText){
  const fallbackReasons = [
    "RDKit nao instalado no backend",
    "SMILES invalido",
    "Falha ao renderizar estrutura",
    "SMILES vazio",
    "RDKit indisponivel",
  ];

  const matchedReason = fallbackReasons.find((reason) => svgText.includes(reason));
  if (matchedReason) {
    return { mode: "fallback", reason: matchedReason };
  }

  return { mode: "rdkit", reason: "" };
}

function mapFallbackReason(reason){
  switch (reason) {
    case "RDKit nao instalado no backend":
      return t("structure_reason_rdkit_missing");
    case "SMILES invalido":
      return t("structure_reason_smiles_invalid");
    case "Falha ao renderizar estrutura":
      return t("structure_reason_render_failed");
    case "SMILES vazio":
      return t("structure_reason_smiles_empty");
    case "RDKit indisponivel":
      return t("structure_reason_rdkit_unavailable");
    default:
      return reason || "";
  }
}

function updateStructureHint(){
  const hintEl = el("structureHint");
  if (!hintEl) return;

  hintEl.classList.remove("hint-success", "hint-warning");

  if (structureRenderStatus.mode === "rdkit") {
    hintEl.textContent = t("structure_status_rdkit");
    hintEl.classList.add("hint-success");
    return;
  }

  if (structureRenderStatus.mode === "fallback") {
    const reason = mapFallbackReason(structureRenderStatus.reason);
    hintEl.textContent = reason
      ? `${t("structure_status_fallback")}: ${reason}`
      : t("structure_status_fallback");
    hintEl.classList.add("hint-warning");
    return;
  }

  if (structureRenderStatus.mode === "unavailable") {
    hintEl.textContent = t("structure_status_unavailable");
    hintEl.classList.add("hint-warning");
    return;
  }

  hintEl.textContent = t("structure_hint");
}

async function loadCategories(){
  const res = await fetch(`${API_BASE}/api/categories`);
  const data = await res.json();

  const sel = el("categorySelect");
  sel.innerHTML = "";

  // first option = all categories
  const all = document.createElement("option");
  all.value = "";
  all.textContent = t("category_all");
  sel.appendChild(all);

  data.items.forEach(item => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.label;
    sel.appendChild(opt);
  });
}

async function loadSystems(category){
  const url = category
    ? `${API_BASE}/api/systems?category=${encodeURIComponent(category)}`
    : `${API_BASE}/api/systems`;
  const res = await fetch(url);
  const data = await res.json();

  const sel = el("systemSelect");
  sel.innerHTML = "";
  data.items.forEach(item => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.label;
    sel.appendChild(opt);
  });
}

function getAxisSettings(){
  const phMinInput = Number(el("phMinInput").value);
  const phMaxInput = Number(el("phMaxInput").value);
  const fracMinInput = Number(el("fracMinInput").value);
  const fracMaxInput = Number(el("fracMaxInput").value);

  let phMin = Number.isFinite(phMinInput) ? phMinInput : DEFAULT_AXES.phMin;
  let phMax = Number.isFinite(phMaxInput) ? phMaxInput : DEFAULT_AXES.phMax;
  let fracMin = Number.isFinite(fracMinInput) ? fracMinInput : DEFAULT_AXES.fracMin;
  let fracMax = Number.isFinite(fracMaxInput) ? fracMaxInput : DEFAULT_AXES.fracMax;

  if (phMin > phMax) {
    [phMin, phMax] = [phMax, phMin];
  }

  fracMin = Math.max(0, Math.min(1, fracMin));
  fracMax = Math.max(0, Math.min(1, fracMax));
  if (fracMin > fracMax) {
    [fracMin, fracMax] = [fracMax, fracMin];
  }

  if (phMin === phMax) phMax = phMin + 0.1;
  if (fracMin === fracMax) fracMax = Math.min(1, fracMin + 0.01);

  el("phMinInput").value = phMin.toFixed(2).replace(/\.00$/, "");
  el("phMaxInput").value = phMax.toFixed(2).replace(/\.00$/, "");
  el("fracMinInput").value = fracMin.toFixed(2).replace(/\.00$/, "");
  el("fracMaxInput").value = fracMax.toFixed(2).replace(/\.00$/, "");

  return { phMin, phMax, fracMin, fracMax };
}

function getOptionalRange(minInputId, maxInputId){
  const minRaw = el(minInputId).value.trim();
  const maxRaw = el(maxInputId).value.trim();

  const minParsed = minRaw === "" ? undefined : Number(minRaw);
  const maxParsed = maxRaw === "" ? undefined : Number(maxRaw);

  const hasMin = Number.isFinite(minParsed);
  const hasMax = Number.isFinite(maxParsed);

  if (!hasMin && !hasMax) {
    return { min: undefined, max: undefined };
  }

  if (!hasMin || !hasMax) {
    return {
      min: hasMin ? minParsed : undefined,
      max: hasMax ? maxParsed : undefined,
    };
  }

  let min = minParsed;
  let max = maxParsed;
  if (min > max) {
    [min, max] = [max, min];
  }

  if (min === max) {
    max = min + 0.1;
  }

  return { min, max };
}

function getDerivedAxisSettings(){
  return {
    qef: {
      x: getOptionalRange("qefPhMinInput", "qefPhMaxInput"),
      y: getOptionalRange("qefMinInput", "qefMaxInput"),
    },
    tau: {
      x: getOptionalRange("tauPhMinInput", "tauPhMaxInput"),
      y: getOptionalRange("tauMinInput", "tauMaxInput"),
    },
    beta: {
      x: getOptionalRange("betaPhMinInput", "betaPhMaxInput"),
      y: getOptionalRange("betaMinInput", "betaMaxInput"),
    },
    logAlpha: {
      x: getOptionalRange("logAlphaPhMinInput", "logAlphaPhMaxInput"),
      y: getOptionalRange("logAlphaMinInput", "logAlphaMaxInput"),
    },
  };
}

function buildChart(datasets, axes){
  // Find the canvas and its container
  const oldCanvas = el("alphaChart");
  const container = oldCanvas.parentElement;
  
  // Destroy any existing chart
  if(window.chart) {
    try {
      window.chart.destroy();
    } catch(e) {}
  }
  
  // Remove and recreate the canvas completely to avoid "already in use" error
  oldCanvas.remove();
  const newCanvas = document.createElement("canvas");
  newCanvas.id = "alphaChart";
  newCanvas.style.maxHeight = "400px";
  container.appendChild(newCanvas);
  
  const ctx = newCanvas.getContext("2d");
  
  window.chart = new Chart(ctx, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      parsing: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true },
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || items.length === 0) return "";
              return `pH = ${Number(items[0].parsed.x).toFixed(2)}`;
            },
            label: (context) => `${context.dataset.label} = ${Number(context.parsed.y).toFixed(3)}`,
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: axes.phMin,
          max: axes.phMax,
          title: { display: true, text: "pH", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: {
            color: "#d8e6f2",
            stepSize: 1,
            autoSkip: false,
            callback: (value) => Number(value).toFixed(0)
          }
        },
        y: {
          title: { display: true, text: "α", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" },
          min: axes.fracMin,
          max: axes.fracMax
        }
      }
    }
  });
}

function buildQefDataset(alphaDatasets, maxCharge){
  if (!Array.isArray(alphaDatasets) || alphaDatasets.length === 0) {
    return [];
  }

  const firstSeries = alphaDatasets[0]?.data;
  if (!Array.isArray(firstSeries) || firstSeries.length === 0) {
    return [];
  }

  const qefPoints = [];
  for (let pointIndex = 0; pointIndex < firstSeries.length; pointIndex += 1) {
    const ph = Number(firstSeries[pointIndex].x);
    let qefValue = 0;

    for (let speciesIndex = 0; speciesIndex < alphaDatasets.length; speciesIndex += 1) {
      const fraction = Number(alphaDatasets[speciesIndex]?.data?.[pointIndex]?.y ?? 0);
      const charge = Number(maxCharge) - speciesIndex;
      qefValue += charge * fraction;
    }

    qefPoints.push({ x: ph, y: qefValue });
  }

  return qefPoints;
}

function waterAtPh(ph, pkw){
  return Math.pow(10, -ph) - Math.pow(10, ph - pkw);
}

function buildTauDataset(alphaDatasets, maxCharge, concentration, pkw){
  const qefPoints = buildQefDataset(alphaDatasets, maxCharge);
  return qefPoints.map((point) => ({
    x: point.x,
    y: waterAtPh(point.x, pkw) + (point.y * concentration),
  }));
}

function buildBetaDatasets(alphaDatasets, pkw, concentration){
  if (!Array.isArray(alphaDatasets) || alphaDatasets.length === 0) {
    return { system: [], wat: [], total: [] };
  }

  const firstSeries = alphaDatasets[0]?.data;
  if (!Array.isArray(firstSeries) || firstSeries.length === 0) {
    return { system: [], wat: [], total: [] };
  }

  const ln10 = Math.log(10);
  const betaSystemPoints = [];
  const betaWatPoints = [];
  const betaTotalPoints = [];

  for (let pointIndex = 0; pointIndex < firstSeries.length; pointIndex += 1) {
    const ph = Number(firstSeries[pointIndex]?.x ?? 0);
    const fractions = alphaDatasets.map((series) => Number(series?.data?.[pointIndex]?.y ?? 0));

    const nbar = fractions.reduce((acc, fraction, k) => acc + (k * fraction), 0);
    const variance = fractions.reduce((acc, fraction, k) => {
      const delta = k - nbar;
      return acc + (fraction * delta * delta);
    }, 0);

    const betaSystem = concentration * ln10 * variance;
    const hPlus = Math.pow(10, -ph);
    const ohMinus = Math.pow(10, ph - pkw);
    const betaWat = Math.log(10) * (hPlus + ohMinus);
    const betaTotal = betaSystem + betaWat;

    betaSystemPoints.push({ x: ph, y: betaSystem });
    betaWatPoints.push({ x: ph, y: betaWat });
    betaTotalPoints.push({ x: ph, y: betaTotal });
  }

  return {
    system: betaSystemPoints,
    wat: betaWatPoints,
    total: betaTotalPoints,
  };
}

function buildLogAlphaDatasets(alphaDatasets){
  if (!Array.isArray(alphaDatasets) || alphaDatasets.length === 0) {
    return [];
  }

  return alphaDatasets.map((dataset) => ({
    label: `log ${dataset.label}`,
    data: (dataset.data ?? []).map((point) => {
      const y = Number(point?.y ?? 0);
      return {
        x: Number(point?.x ?? 0),
        y: y > 0 ? Math.log10(y) : null,
      };
    }),
    borderColor: dataset.borderColor,
    backgroundColor: dataset.backgroundColor,
    fill: false,
    tension: 0.2,
    parsing: false,
    spanGaps: true,
  }));
}

function buildQefChart(alphaDatasets, axes, maxCharge, qefAxes){
  const oldCanvas = el("qefChart");
  const container = oldCanvas.parentElement;

  if(window.qefChart) {
    try {
      window.qefChart.destroy();
    } catch(e) {}
  }

  oldCanvas.remove();
  const newCanvas = document.createElement("canvas");
  newCanvas.id = "qefChart";
  newCanvas.style.maxHeight = "260px";
  container.appendChild(newCanvas);

  const qefPoints = buildQefDataset(alphaDatasets, maxCharge);
  const ctx = newCanvas.getContext("2d");

  window.qefChart = new Chart(ctx, {
    type: "line",
    data: {
      datasets: [{
        label: "qef",
        data: qefPoints,
        borderColor: "#f59e0b",
        backgroundColor: "#f59e0b",
        fill: false,
        tension: 0.2,
        parsing: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true },
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || items.length === 0) return "";
              return `pH = ${Number(items[0].parsed.x).toFixed(2)}`;
            },
            label: (context) => `${context.dataset.label} = ${Number(context.parsed.y).toFixed(4)}`,
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: qefAxes.x.min ?? axes.phMin,
          max: qefAxes.x.max ?? axes.phMax,
          title: { display: true, text: "pH", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" }
        },
        y: {
          title: { display: true, text: "qef", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" },
          min: qefAxes.y.min,
          max: qefAxes.y.max,
        }
      }
    }
  });
}

function buildTauChart(alphaDatasets, axes, maxCharge, concentration, pkw, tauAxes){
  const oldCanvas = el("tauChart");
  const container = oldCanvas.parentElement;

  if(window.tauChart) {
    try {
      window.tauChart.destroy();
    } catch(e) {}
  }

  oldCanvas.remove();
  const newCanvas = document.createElement("canvas");
  newCanvas.id = "tauChart";
  newCanvas.style.maxHeight = "260px";
  container.appendChild(newCanvas);

  const tauPoints = buildTauDataset(alphaDatasets, maxCharge, concentration, pkw);
  const ctx = newCanvas.getContext("2d");

  window.tauChart = new Chart(ctx, {
    type: "line",
    data: {
      datasets: [{
        label: "tau",
        data: tauPoints,
        borderColor: "#14b8a6",
        backgroundColor: "#14b8a6",
        fill: false,
        tension: 0.2,
        parsing: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true },
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || items.length === 0) return "";
              return `pH = ${Number(items[0].parsed.x).toFixed(2)}`;
            },
            label: (context) => `${context.dataset.label} = ${Number(context.parsed.y).toFixed(4)}`,
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: tauAxes.x.min ?? axes.phMin,
          max: tauAxes.x.max ?? axes.phMax,
          title: { display: true, text: "pH", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" }
        },
        y: {
          title: { display: true, text: "tau", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" },
          min: tauAxes.y.min,
          max: tauAxes.y.max,
        }
      }
    }
  });
}

function buildBetaChart(alphaDatasets, axes, pkw, concentration, betaAxes){
  const oldCanvas = el("betaChart");
  const container = oldCanvas.parentElement;

  if(window.betaChart) {
    try {
      window.betaChart.destroy();
    } catch(e) {}
  }

  oldCanvas.remove();
  const newCanvas = document.createElement("canvas");
  newCanvas.id = "betaChart";
  newCanvas.style.maxHeight = "260px";
  container.appendChild(newCanvas);

  const beta = buildBetaDatasets(alphaDatasets, pkw, concentration);
  const ctx = newCanvas.getContext("2d");

  window.betaChart = new Chart(ctx, {
    type: "line",
    data: {
      datasets: [
        {
          label: "β_total",
          data: beta.total,
          borderColor: "#22c55e",
          backgroundColor: "#22c55e",
          fill: false,
          tension: 0.2,
          parsing: false,
          borderWidth: 3,
        },
        {
          label: "β_sistema",
          data: beta.system,
          borderColor: "#eab308",
          backgroundColor: "#eab308",
          fill: false,
          tension: 0.2,
          parsing: false,
          borderWidth: 2,
        },
        {
          label: "β_wat",
          data: beta.wat,
          borderColor: "#ef4444",
          backgroundColor: "#ef4444",
          fill: false,
          tension: 0.2,
          parsing: false,
          borderWidth: 2,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true },
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || items.length === 0) return "";
              return `pH = ${Number(items[0].parsed.x).toFixed(2)}`;
            },
            label: (context) => `${context.dataset.label} = ${Number(context.parsed.y).toFixed(4)}`,
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: betaAxes.x.min ?? axes.phMin,
          max: betaAxes.x.max ?? axes.phMax,
          title: { display: true, text: "pH", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" }
        },
        y: {
          title: { display: true, text: "beta", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" },
          min: betaAxes.y.min,
          max: betaAxes.y.max,
        }
      }
    }
  });
}

function buildLogAlphaChart(alphaDatasets, axes, logAlphaAxes){
  const oldCanvas = el("logAlphaChart");
  const container = oldCanvas.parentElement;

  if(window.logAlphaChart) {
    try {
      window.logAlphaChart.destroy();
    } catch(e) {}
  }

  oldCanvas.remove();
  const newCanvas = document.createElement("canvas");
  newCanvas.id = "logAlphaChart";
  newCanvas.style.maxHeight = "260px";
  container.appendChild(newCanvas);

  const logDatasets = buildLogAlphaDatasets(alphaDatasets);
  const ctx = newCanvas.getContext("2d");

  window.logAlphaChart = new Chart(ctx, {
    type: "line",
    data: { datasets: logDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true },
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || items.length === 0) return "";
              return `pH = ${Number(items[0].parsed.x).toFixed(2)}`;
            },
            label: (context) => {
              if (context.parsed.y === null || context.parsed.y === undefined) {
                return `${context.dataset.label} = -∞`;
              }
              return `${context.dataset.label} = ${Number(context.parsed.y).toFixed(4)}`;
            },
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: logAlphaAxes.x.min ?? axes.phMin,
          max: logAlphaAxes.x.max ?? axes.phMax,
          title: { display: true, text: "pH", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" }
        },
        y: {
          title: { display: true, text: "log α", color: "#e3edf6" },
          border: { color: "rgba(173, 204, 224, 0.75)" },
          grid: { color: "rgba(154, 190, 214, 0.20)" },
          ticks: { color: "#d8e6f2" },
          min: logAlphaAxes.y.min,
          max: logAlphaAxes.y.max,
        }
      }
    }
  });
}

function renderDerivedCharts(){
  if (!Array.isArray(latestAlphaDatasets) || latestAlphaDatasets.length === 0 || !latestAxes) {
    return;
  }

  const pkw = Number(el("pkwInput").value);
  const safePkw = Number.isFinite(pkw) ? pkw : DEFAULT_PKW;
  const derivedAxes = getDerivedAxisSettings();

  const concentration = Number(el("concentrationInput").value);
  const safeConcentration = Number.isFinite(concentration) ? concentration : 0;
  buildBetaChart(latestAlphaDatasets, latestAxes, safePkw, safeConcentration, derivedAxes.beta);
  buildLogAlphaChart(latestAlphaDatasets, latestAxes, derivedAxes.logAlpha);

  const maxCharge = systemLibrary.getSelectedSystemState().maxCharge ?? 0;

  if (!Number.isFinite(concentration) || !Number.isFinite(pkw)) {
    return;
  }

  buildQefChart(latestAlphaDatasets, latestAxes, maxCharge, derivedAxes.qef);
  buildTauChart(latestAlphaDatasets, latestAxes, maxCharge, concentration, pkw, derivedAxes.tau);
}

function fmtNumber(v, fmt){
  if(v === null || v === undefined) return "";
  if(typeof v === "string") return v;  // If already a string (like "-∞"), return as-is
  if(fmt === "" || fmt === null || fmt === undefined) return String(v);  // If no format, return raw
  const n = Number(v);
  if(!Number.isFinite(n)) return String(v);
  // fmt exemplo: "0.000" => 3 casas
  const m = fmt.match(/0\.(0+)/);
  const d = m ? m[1].length : 3;
  if(n !== 0 && Math.abs(n) < 0.01){
    return n.toExponential(d);
  }
  return n.toFixed(d);
}

function renderSummaryTable(system){
  const tbody = el("summaryTable").querySelector("tbody");
  tbody.innerHTML = "";

  const pairs = [
    [t("max_charge"), system.charge],
    ...Array.from({ length: 8 }, (_, index) => [
      `pKa${index + 1}`,
      system.pka_values[index] ?? ""
    ])
  ];

  const labelRow = document.createElement("tr");
  labelRow.innerHTML = pairs
    .map(([label]) => `<td class="summary-label">${label}</td>`)
    .join("");

  const valueRow = document.createElement("tr");
  valueRow.innerHTML = pairs
    .map(([, value]) => `<td class="summary-value">${value === "" ? "" : fmtNumber(value, "0.000")}</td>`)
    .join("");

  tbody.appendChild(labelRow);
  tbody.appendChild(valueRow);
}

function renderTable(rows, tableId = "varsTable"){
  const tbody = el(tableId).querySelector("tbody");
  tbody.innerHTML = "";

  rows.forEach(r => {
    const tr = document.createElement("tr");
    const valueText = fmtNumber(r.value, r.format ?? "0.000");

    tr.innerHTML = `
      <td>${r.name}</td>
      <td>${valueText}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderVariablePanels(rows){
  const auxiliaryKeys = new Set(["qef", "tau", "wat", "qquad", "qwat", "beta", "beta_wat", "beta_total"]);
  const auxLabelByKey = {
    qef: "qef",
    tau: "τ",
    wat: "Wat",
    qquad: "qquad",
    qwat: "qwat",
    beta: "β",
    beta_wat: "β_wat",
    beta_total: "β_total",
  };

  const primaryRows = [];
  const auxRowsByKey = new Map();

  rows.forEach((row) => {
    const key = String(row?.name ?? "").trim().toLowerCase();
    if (auxiliaryKeys.has(key)) {
      auxRowsByKey.set(key, row);
      return;
    }
    primaryRows.push(row);
  });

  const orderedAuxRows = ["wat", "qef", "qquad", "qwat", "tau", "beta", "beta_wat", "beta_total"].map((key) => {
    const found = auxRowsByKey.get(key);
    if (found) return found;
    return {
      name: auxLabelByKey[key],
      value: "",
      format: "",
    };
  });

  renderTable(primaryRows, "varsTable");
  renderTable(orderedAuxRows, "varsAuxTable");
}

async function loadStructure(systemId){
  // API retorna svg (texto) ou uma url
  const res = await fetch(`${API_BASE}/api/structure/${encodeURIComponent(systemId)}`);
  if(!res.ok){
    el("structureBox").innerHTML = `<span style="color:#9ca3af">${t("no_structure")}</span>`;
    structureRenderStatus = { mode: "unavailable", reason: "" };
    updateStructureHint();
    return;
  }
  const svgText = await res.text();
  el("structureBox").innerHTML = svgText;
  structureRenderStatus = detectStructureStatus(svgText);
  updateStructureHint();
}

async function loadSystemSummary(systemId){
  const res = await fetch(`${API_BASE}/api/system/${encodeURIComponent(systemId)}`);
  if(!res.ok){
    systemLibrary.syncSelectedSystem(systemId, { charge: null, pka_values: [] }, "");
    renderSummaryTable({ charge: "", pka_values: [] });
    return;
  }
  const system = await res.json();
  const systemLabel = el("systemSelect").selectedOptions[0]?.textContent ?? "";
  systemLibrary.syncSelectedSystem(systemId, system, systemLabel);
  renderSummaryTable(system);
}

async function run(){
  const systemId = el("systemSelect").value;
  const axes = getAxisSettings();

  await Promise.all([
    loadStructure(systemId),
    loadSystemSummary(systemId)
  ]);

  const res = await fetch(`${API_BASE}/api/calc/alpha`, {
    method: "POST",
    headers: { "Content-Type":"application/json" },
    body: JSON.stringify({
      system_id: systemId,
      ph_min: axes.phMin,
      ph_max: axes.phMax,
      ph_points: 281,
      lang: currentLang
    })
  });

  const payload = await res.json();
  latestAlphaDatasets = payload.datasets;
  latestAxes = axes;

  // datasets: [{label, data:[{x,y}...]}]
  buildChart(payload.datasets, axes);
  renderDerivedCharts();
  
  // Calculate single pH results automatically
  await calculateSinglePh();
}

async function calculateSinglePh(){
  const systemId = el("systemSelect").value;
  const phValue = Number(el("singlePhInput").value);
  const concentrationValue = Number(el("concentrationInput").value);
  const pkwValue = Number(el("pkwInput").value);

  if (!systemId) {
    renderVariablePanels([]);
    return;
  }

  if (!Number.isFinite(phValue)) {
    renderVariablePanels([]);
    return;
  }

  if (!Number.isFinite(concentrationValue)) {
    renderVariablePanels([]);
    return;
  }

  if (!Number.isFinite(pkwValue)) {
    renderVariablePanels([]);
    return;
  }

  renderDerivedCharts();

  try {
    const res = await fetch(`${API_BASE}/api/calc/single-ph`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_id: systemId,
        ph: phValue,
        concentration: concentrationValue,
        pkw: pkwValue,
        lang: currentLang
      })
    });

    if (!res.ok) {
      renderVariablePanels([]);
      return;
    }

    const payload = await res.json();
    renderSinglePhResultsAsTable(payload);
  } catch (err) {
    renderVariablePanels([]);
  }
}

function renderSinglePhResultsAsTable(data) {
  const rows = systemLibrary.buildBaseVariableRows();

  rows.push({
    name: "pH_sel",
    value: data.ph,
    format: "0.0000",
    note: "pH selecionado"
  });

  if (data.qef !== undefined && data.qef !== null) {
    rows.push({
      name: "qef",
      value: data.qef,
      format: "0.0000",
      note: "carga efetiva"
    });
  }

  if (data.tau !== undefined && data.tau !== null) {
    rows.push({
      name: "tau",
      value: data.tau,
      format: "0.0000",
      note: "momento central de carga"
    });
  }

  if (data.wat !== undefined && data.wat !== null) {
    rows.push({
      name: "Wat",
      value: data.wat,
      format: "0.0000",
      note: "mol/L"
    });
  }

  if (data.qquad !== undefined && data.qquad !== null) {
    rows.push({
      name: "qquad",
      value: data.qquad,
      format: "0.0000",
      note: "segundo momento de carga"
    });
  }

  if (data.beta !== undefined && data.beta !== null) {
    rows.push({
      name: "beta",
      value: data.beta,
      format: "0.0000",
      note: "d(nbar)/d(pH)"
    });
  }

  if (data.beta_wat !== undefined && data.beta_wat !== null) {
    rows.push({
      name: "beta_wat",
      value: data.beta_wat,
      format: "0.0000",
      note: "ln(10) * ([H+] + [OH-])"
    });
  }

  if (data.beta_total !== undefined && data.beta_total !== null) {
    rows.push({
      name: "beta_total",
      value: data.beta_total,
      format: "0.0000",
      note: "beta_sistema + beta_wat"
    });
  }

  // Add alpha fractions
  if (data.alpha_fractions && data.alpha_fractions.length > 0) {
    data.alpha_fractions.forEach((fraction, index) => {
      rows.push({
        name: `α${_to_subscript(index)}`,
        value: fraction,
        format: "0.0000",
        note: `espécie ${index}`
      });
    });
  }

  // Add log alpha fractions
  if (data.log_alpha_fractions && data.log_alpha_fractions.length > 0) {
    data.log_alpha_fractions.forEach((logAlpha, index) => {
      rows.push({
        name: `log α${_to_subscript(index)}`,
        value: logAlpha === -Infinity ? "-∞" : logAlpha,
        format: logAlpha === -Infinity ? "" : "0.0000",
        note: `log(espécie ${index})`
      });
    });
  }

  renderVariablePanels(rows);
}

function _to_subscript(value) {
  const table = "₀₁₂₃₄₅₆₇₈₉";
  return String(value).split("").map(c => {
    const idx = parseInt(c);
    return isNaN(idx) ? c : table[idx];
  }).join("");
}

function _sanitizeFileName(rawName) {
  const cleaned = (rawName || "").trim().replace(/[\\/:*?"<>|]/g, "_");
  if (!cleaned) return "alphadist_export.xlsx";
  return cleaned.toLowerCase().endsWith(".xlsx") ? cleaned : `${cleaned}.xlsx`;
}

async function exportCurrentDataToXlsx() {
  const systemId = el("systemSelect").value;
  if (!systemId) {
    return;
  }

  if (!Array.isArray(latestAlphaDatasets) || latestAlphaDatasets.length === 0) {
    return;
  }

  const categorySelect = el("categorySelect");
  const categoryLabel = categorySelect.selectedOptions[0]?.textContent ?? "";
  const fileName = _sanitizeFileName(el("exportFileNameInput").value);
  const concentration = Number(el("concentrationInput").value);
  const pkw = Number(el("pkwInput").value);
  const safeConcentration = Number.isFinite(concentration) ? concentration : 0;
  const safePkw = Number.isFinite(pkw) ? pkw : 14;

  const systemRes = await fetch(`${API_BASE}/api/system/${encodeURIComponent(systemId)}`);
  if (!systemRes.ok) {
    return;
  }
  const system = await systemRes.json();

  const maxCharge = Number(system.charge ?? 0);
  const pkaValues = Array.isArray(system.pka_values) ? system.pka_values : [];
  const speciesCount = latestAlphaDatasets.length;
  const alphaHeaders = Array.from({ length: speciesCount }, (_, i) => `alpha_${i}`);
  const logAlphaHeaders = Array.from({ length: speciesCount }, (_, i) => `log_alpha_${i}`);

  const sheetRows = [
    ["Nome do composto", system.label ?? ""],
    ["Categoria", categoryLabel],
    ["SMILES", system.smiles ?? ""],
    ["pKas", pkaValues.join("; ")],
    ["Carga maxima", maxCharge],
  ];

  while (sheetRows.length < 9) {
    sheetRows.push([]);
  }

  sheetRows.push([
    "pH",
    ...alphaHeaders,
    "qef",
    ...logAlphaHeaders,
    "tau",
    "qquad",
  ]);

  const firstSeries = latestAlphaDatasets[0]?.data ?? [];
  for (let pointIndex = 0; pointIndex < firstSeries.length; pointIndex += 1) {
    const ph = Number(firstSeries[pointIndex]?.x ?? 0);
    const alphas = latestAlphaDatasets.map((series) => Number(series?.data?.[pointIndex]?.y ?? 0));

    let qef = 0;
    let qquad = 0;
    for (let i = 0; i < alphas.length; i += 1) {
      const charge = maxCharge - i;
      qef += charge * alphas[i];
      qquad += (charge ** 2) * alphas[i];
    }

    const wat = waterAtPh(ph, safePkw);
    const tau = wat + (qef * safeConcentration);
    const logAlphas = alphas.map((value) => (value > 0 ? Math.log10(value) : "-inf"));

    sheetRows.push([
      ph,
      ...alphas,
      qef,
      ...logAlphas,
      tau,
      qquad,
    ]);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
  worksheet["!cols"] = [
    { wch: 12 },
    ...Array.from({ length: speciesCount }, () => ({ wch: 12 })),
    { wch: 12 },
    ...Array.from({ length: speciesCount }, () => ({ wch: 14 })),
    { wch: 12 },
    { wch: 12 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "AlphaDist_Data");

  if (window.showSaveFilePicker) {
    const handle = await window.showSaveFilePicker({
      suggestedName: fileName,
      types: [
        {
          description: "Excel Workbook",
          accept: { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] },
        },
      ],
    });
    const writable = await handle.createWritable();
    const data = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    await writable.write(data);
    await writable.close();
    return;
  }

  XLSX.writeFile(workbook, fileName);
}

function scheduleSinglePhCalculation() {
  if (singlePhDebounceTimer) {
    clearTimeout(singlePhDebounceTimer);
  }
  singlePhDebounceTimer = setTimeout(() => {
    calculateSinglePh();
  }, 300);
}

function scheduleAxisUpdate() {
  if (axisDebounceTimer) {
    clearTimeout(axisDebounceTimer);
  }
  axisDebounceTimer = setTimeout(() => {
    applyAlphaAxes();
  }, 350);
}

function scheduleAlphaDataUpdate() {
  if (alphaDataDebounceTimer) {
    clearTimeout(alphaDataDebounceTimer);
  }
  alphaDataDebounceTimer = setTimeout(() => {
    run();
  }, 350);
}

function applyAlphaAxes() {
  if (!Array.isArray(latestAlphaDatasets) || latestAlphaDatasets.length === 0) {
    return;
  }

  const axes = getAxisSettings();
  latestAxes = axes;
  buildChart(latestAlphaDatasets, axes);
  renderDerivedCharts();
}

function resetAlphaAxesToDefault() {
  el("phMinInput").value = DEFAULT_AXES.phMin;
  el("phMaxInput").value = DEFAULT_AXES.phMax;
  el("fracMinInput").value = DEFAULT_AXES.fracMin;
  el("fracMaxInput").value = DEFAULT_AXES.fracMax;
  applyAlphaAxes();
}

function clearInputs(ids) {
  ids.forEach((id) => {
    const input = el(id);
    if (input) {
      input.value = "";
    }
  });
}

function resetQefAxesToDefault() {
  clearInputs(["qefPhMinInput", "qefPhMaxInput", "qefMinInput", "qefMaxInput"]);
  renderDerivedCharts();
}

function resetTauAxesToDefault() {
  clearInputs(["tauPhMinInput", "tauPhMaxInput", "tauMinInput", "tauMaxInput"]);
  renderDerivedCharts();
}

function resetBetaAxesToDefault() {
  clearInputs(["betaPhMinInput", "betaPhMaxInput", "betaMinInput", "betaMaxInput"]);
  renderDerivedCharts();
}

function resetLogAlphaAxesToDefault() {
  clearInputs(["logAlphaPhMinInput", "logAlphaPhMaxInput", "logAlphaMinInput", "logAlphaMaxInput"]);
  renderDerivedCharts();
}

el("langSelect").addEventListener("change", (e) => loadI18n(e.target.value));
el("categorySelect").addEventListener("change", async (e) => {
  await loadSystems(e.target.value);
  await run();
});
el("systemSelect").addEventListener("change", run);
el("applyAxisBtn").addEventListener("click", resetAlphaAxesToDefault);
el("qefResetAxisBtn").addEventListener("click", resetQefAxesToDefault);
el("tauResetAxisBtn").addEventListener("click", resetTauAxesToDefault);
el("betaResetAxisBtn").addEventListener("click", resetBetaAxesToDefault);
el("logAlphaResetAxisBtn").addEventListener("click", resetLogAlphaAxesToDefault);
el("phMinInput").addEventListener("input", scheduleAlphaDataUpdate);
el("phMaxInput").addEventListener("input", scheduleAlphaDataUpdate);
el("fracMinInput").addEventListener("input", scheduleAxisUpdate);
el("fracMaxInput").addEventListener("input", scheduleAxisUpdate);
el("phMinInput").addEventListener("change", run);
el("phMaxInput").addEventListener("change", run);
el("fracMinInput").addEventListener("change", applyAlphaAxes);
el("fracMaxInput").addEventListener("change", applyAlphaAxes);
el("singlePhInput").addEventListener("input", scheduleSinglePhCalculation);
el("singlePhInput").addEventListener("change", calculateSinglePh);
el("concentrationInput").addEventListener("input", scheduleSinglePhCalculation);
el("concentrationInput").addEventListener("change", calculateSinglePh);
el("pkwInput").addEventListener("input", scheduleSinglePhCalculation);
el("pkwInput").addEventListener("change", calculateSinglePh);
el("qefMinInput").addEventListener("input", renderDerivedCharts);
el("qefMaxInput").addEventListener("input", renderDerivedCharts);
el("tauMinInput").addEventListener("input", renderDerivedCharts);
el("tauMaxInput").addEventListener("input", renderDerivedCharts);
el("qefPhMinInput").addEventListener("input", renderDerivedCharts);
el("qefPhMaxInput").addEventListener("input", renderDerivedCharts);
el("tauPhMinInput").addEventListener("input", renderDerivedCharts);
el("tauPhMaxInput").addEventListener("input", renderDerivedCharts);
el("qefMinInput").addEventListener("change", renderDerivedCharts);
el("qefMaxInput").addEventListener("change", renderDerivedCharts);
el("tauMinInput").addEventListener("change", renderDerivedCharts);
el("tauMaxInput").addEventListener("change", renderDerivedCharts);
el("qefPhMinInput").addEventListener("change", renderDerivedCharts);
el("qefPhMaxInput").addEventListener("change", renderDerivedCharts);
el("tauPhMinInput").addEventListener("change", renderDerivedCharts);
el("tauPhMaxInput").addEventListener("change", renderDerivedCharts);
el("betaMinInput").addEventListener("input", renderDerivedCharts);
el("betaMaxInput").addEventListener("input", renderDerivedCharts);
el("betaPhMinInput").addEventListener("input", renderDerivedCharts);
el("betaPhMaxInput").addEventListener("input", renderDerivedCharts);
el("betaMinInput").addEventListener("change", renderDerivedCharts);
el("betaMaxInput").addEventListener("change", renderDerivedCharts);
el("betaPhMinInput").addEventListener("change", renderDerivedCharts);
el("betaPhMaxInput").addEventListener("change", renderDerivedCharts);
el("logAlphaMinInput").addEventListener("input", renderDerivedCharts);
el("logAlphaMaxInput").addEventListener("input", renderDerivedCharts);
el("logAlphaPhMinInput").addEventListener("input", renderDerivedCharts);
el("logAlphaPhMaxInput").addEventListener("input", renderDerivedCharts);
el("logAlphaMinInput").addEventListener("change", renderDerivedCharts);
el("logAlphaMaxInput").addEventListener("change", renderDerivedCharts);
el("logAlphaPhMinInput").addEventListener("change", renderDerivedCharts);
el("logAlphaPhMaxInput").addEventListener("change", renderDerivedCharts);
el("exportXlsxBtn").addEventListener("click", () => {
  exportCurrentDataToXlsx();
});
el("structureZoomBtn").addEventListener("click", toggleStructureZoom);
el("singlePhInput").addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    if (singlePhDebounceTimer) {
      clearTimeout(singlePhDebounceTimer);
      singlePhDebounceTimer = null;
    }
    calculateSinglePh();
  }
});

(async function init(){
  await loadI18n("pt");
  await loadCategories();
  await loadSystems("");
  await run();
})();