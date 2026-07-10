(function (global) {
  const selectedSystemState = {
    systemId: "",
    label: "",
    maxCharge: null,
    pkaValues: [],
    pkaMap: {},
  };

  function normalizeNumber(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function buildPkaMap(pkaValues) {
    return pkaValues.reduce((map, value, index) => {
      map[`pKa${index + 1}`] = value;
      return map;
    }, {});
  }

  function syncSelectedSystem(systemId, system, label) {
    const normalizedPkaValues = Array.isArray(system?.pka_values)
      ? system.pka_values
          .map((value) => normalizeNumber(value))
          .filter((value) => value !== null)
      : [];

    selectedSystemState.systemId = systemId ?? "";
    selectedSystemState.label = label ?? "";
    selectedSystemState.maxCharge = normalizeNumber(system?.charge);
    selectedSystemState.pkaValues = normalizedPkaValues;
    selectedSystemState.pkaMap = buildPkaMap(normalizedPkaValues);

    return getSelectedSystemState();
  }

  function getSelectedSystemState() {
    return {
      systemId: selectedSystemState.systemId,
      label: selectedSystemState.label,
      maxCharge: selectedSystemState.maxCharge,
      pkaValues: [...selectedSystemState.pkaValues],
      pkaMap: { ...selectedSystemState.pkaMap },
    };
  }

  function getPageInputs() {
    return {
      ph: normalizeNumber(document.getElementById("singlePhInput")?.value),
      concentration: normalizeNumber(document.getElementById("concentrationInput")?.value),
      pkw: normalizeNumber(document.getElementById("pkwInput")?.value),
      phMin: normalizeNumber(document.getElementById("phMinInput")?.value),
      phMax: normalizeNumber(document.getElementById("phMaxInput")?.value),
      fracMin: normalizeNumber(document.getElementById("fracMinInput")?.value),
      fracMax: normalizeNumber(document.getElementById("fracMaxInput")?.value),
    };
  }

  function buildBaseVariableRows() {
    const rows = [];

    if (selectedSystemState.maxCharge !== null) {
      rows.push({
        name: "q_max",
        value: selectedSystemState.maxCharge,
        format: "0.000",
      });
    }

    selectedSystemState.pkaValues.forEach((value, index) => {
      rows.push({
        name: `pKa${index + 1}`,
        value,
        format: "0.000",
      });
    });

    return rows;
  }

  global.AlphaDistSystemLibrary = {
    syncSelectedSystem,
    getSelectedSystemState,
    getPageInputs,
    buildBaseVariableRows,
  };
})(window);