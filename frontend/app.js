const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ? "http://localhost:8080"
  : ""; // se você hospedar junto, pode ficar vazio

let i18n = {};
let currentLang = "pt";
let chart = null;
let singlePhDebounceTimer = null;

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
  el("applyAxisBtn").textContent = t("apply_axes");
  el("chartTitle").textContent = t("chart_title");
  el("tableTitle").textContent = t("table_title");
  el("structureTitle").textContent = t("structure_title");
  el("legendHint").textContent = t("legend_hint");
  el("structureHint").textContent = t("structure_hint");
  el("footerText").textContent = t("footer_text");
  el("phMinLabel").textContent = t("ph_min");
  el("phMaxLabel").textContent = t("ph_max");
  el("fracMinLabel").textContent = t("alpha_min");
  el("fracMaxLabel").textContent = t("alpha_max");
  el("singlePhLabel").textContent = t("single_ph_label");
  el("concentrationLabel").textContent = t("concentration_label");
  el("pkwLabel").textContent = t("pkw_label");

  el("thName").textContent = t("th_name");
  el("thValue").textContent = t("th_value");

  // update placeholder options if still empty
  const catSel = el("categorySelect");
  if(catSel.options.length === 1 && catSel.options[0].value === "")
    catSel.options[0].textContent = t("category_all");
  const sysSel = el("systemSelect");
  if(sysSel.options.length === 1 && sysSel.options[0].value === "")
    sysSel.options[0].textContent = t("system_placeholder");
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

function fmtNumber(v, fmt){
  if(v === null || v === undefined) return "";
  if(typeof v === "string") return v;  // If already a string (like "-∞"), return as-is
  if(fmt === "" || fmt === null || fmt === undefined) return String(v);  // If no format, return raw
  // fmt exemplo: "0.000" => 3 casas
  const m = fmt.match(/0\.(0+)/);
  const d = m ? m[1].length : 3;
  return Number(v).toFixed(d);
}

function renderSummaryTable(system){
  const tbody = el("summaryTable").querySelector("tbody");
  tbody.innerHTML = "";

  const rows = [
    [t("max_charge"), system.charge],
    ...Array.from({ length: 8 }, (_, index) => [
      `pKa${index + 1}`,
      system.pka_values[index] ?? ""
    ])
  ];

  rows.forEach(([label, value]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="summary-label">${label}</td>
      <td class="summary-value">${value === "" ? "" : fmtNumber(value, "0.000")}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderTable(rows){
  const tbody = el("varsTable").querySelector("tbody");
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

async function loadStructure(systemId){
  // API retorna svg (texto) ou uma url
  const res = await fetch(`${API_BASE}/api/structure/${encodeURIComponent(systemId)}`);
  if(!res.ok){
    el("structureBox").innerHTML = `<span style="color:#9ca3af">${t("no_structure")}</span>`;
    el("headerStructureBox").innerHTML = `<span style="color:#9ca3af">${t("no_structure")}</span>`;
    return;
  }
  const svgText = await res.text();
  el("structureBox").innerHTML = svgText;
  el("headerStructureBox").innerHTML = svgText;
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

  // datasets: [{label, data:[{x,y}...]}]
  buildChart(payload.datasets, axes);
  
  // Calculate single pH results automatically
  await calculateSinglePh();
}

async function calculateSinglePh(){
  const systemId = el("systemSelect").value;
  const phValue = Number(el("singlePhInput").value);
  const concentrationValue = Number(el("concentrationInput").value);
  const pkwValue = Number(el("pkwInput").value);

  if (!systemId) {
    renderTable([]);
    return;
  }

  if (!Number.isFinite(phValue)) {
    renderTable([]);
    return;
  }

  if (!Number.isFinite(concentrationValue)) {
    renderTable([]);
    return;
  }

  if (!Number.isFinite(pkwValue)) {
    renderTable([]);
    return;
  }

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
      renderTable([]);
      return;
    }

    const payload = await res.json();
    renderSinglePhResultsAsTable(payload);
  } catch (err) {
    renderTable([]);
  }
}

function renderSinglePhResultsAsTable(data) {
  const rows = systemLibrary.buildBaseVariableRows();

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

  // Add water concentration (Wat)
  if (data.wat !== undefined && data.wat !== null) {
    rows.push({
      name: "Wat",
      value: data.wat,
      format: "0.0000",
      note: "mol/L"
    });
  }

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

  if (data.qquad !== undefined && data.qquad !== null) {
    rows.push({
      name: "qquad",
      value: data.qquad,
      format: "0.0000",
      note: "segundo momento de carga"
    });
  }

  renderTable(rows);
}

function _to_subscript(value) {
  const table = "₀₁₂₃₄₅₆₇₈₉";
  return String(value).split("").map(c => {
    const idx = parseInt(c);
    return isNaN(idx) ? c : table[idx];
  }).join("");
}

function scheduleSinglePhCalculation() {
  if (singlePhDebounceTimer) {
    clearTimeout(singlePhDebounceTimer);
  }
  singlePhDebounceTimer = setTimeout(() => {
    calculateSinglePh();
  }, 300);
}

el("langSelect").addEventListener("change", (e) => loadI18n(e.target.value));
el("categorySelect").addEventListener("change", async (e) => {
  await loadSystems(e.target.value);
  await run();
});
el("systemSelect").addEventListener("change", run);
el("applyAxisBtn").addEventListener("click", run);
el("singlePhInput").addEventListener("input", scheduleSinglePhCalculation);
el("singlePhInput").addEventListener("change", calculateSinglePh);
el("concentrationInput").addEventListener("input", scheduleSinglePhCalculation);
el("concentrationInput").addEventListener("change", calculateSinglePh);
el("pkwInput").addEventListener("input", scheduleSinglePhCalculation);
el("pkwInput").addEventListener("change", calculateSinglePh);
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