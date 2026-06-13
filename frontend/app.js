const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ? "http://localhost:8080"
  : ""; // se você hospedar junto, pode ficar vazio

let i18n = {};
let currentLang = "pt";
let chart = null;

const el = (id) => document.getElementById(id);

async function loadI18n(lang){
  const res = await fetch(`i18n/${lang}.json`);
  i18n = await res.json();
  currentLang = lang;
  applyTexts();
}

function t(key){ return i18n[key] ?? key; }

function applyTexts(){
  el("runBtn").textContent = t("run");
  el("chartTitle").textContent = t("chart_title");
  el("tableTitle").textContent = t("table_title");
  el("structureTitle").textContent = t("structure_title");
  el("legendHint").textContent = t("legend_hint");
  el("structureHint").textContent = t("structure_hint");
  el("footerText").textContent = t("footer_text");

  el("thName").textContent = t("th_name");
  el("thValue").textContent = t("th_value");
  el("thEq").textContent = t("th_eq");
  el("thNote").textContent = t("th_note");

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

function buildChart(datasets){
  const ctx = el("alphaChart").getContext("2d");
  if(chart) chart.destroy();

  chart = new Chart(ctx, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      parsing: false, // usaremos {x,y}
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: { display: true }, // Chart.js já permite hide/show clicando
        tooltip: { enabled: true }
      },
      scales: {
        x: { title: { display: true, text: "pH" } },
        y: { title: { display: true, text: "α" }, min: 0, max: 1 }
      }
    }
  });
}

function fmtNumber(v, fmt){
  if(v === null || v === undefined) return "";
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
      <td>${r.name} = ${valueText}</td>
      <td>${r.note ?? ""}</td>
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
    renderSummaryTable({ charge: "", pka_values: [] });
    return;
  }
  const system = await res.json();
  renderSummaryTable(system);
}

async function run(){
  const systemId = el("systemSelect").value;

  await Promise.all([
    loadStructure(systemId),
    loadSystemSummary(systemId)
  ]);

  const res = await fetch(`${API_BASE}/api/calc/alpha`, {
    method: "POST",
    headers: { "Content-Type":"application/json" },
    body: JSON.stringify({
      system_id: systemId,
      ph_min: 0,
      ph_max: 14,
      ph_points: 281,
      lang: currentLang
    })
  });

  const payload = await res.json();

  // datasets: [{label, data:[{x,y}...]}]
  buildChart(payload.datasets);
  renderTable(payload.table_rows);
}

el("langSelect").addEventListener("change", (e) => loadI18n(e.target.value));
el("categorySelect").addEventListener("change", async (e) => {
  await loadSystems(e.target.value);
  await run();
});
el("systemSelect").addEventListener("change", run);
el("runBtn").addEventListener("click", run);

(async function init(){
  await loadI18n("pt");
  await loadCategories();
  await loadSystems("");
  await run();
})();