"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.renderSelectOptions = function renderSelectOptions(selectNode, options) {
  selectNode.textContent = "";

  for (const option of options) {
    const optionNode = document.createElement("option");
    optionNode.value = String(option.value);
    optionNode.textContent = HiberTab.getOptionLabel(option);
    selectNode.appendChild(optionNode);
  }
};

HiberTab.applyPrivateBrowsingAccessRowState = function applyPrivateBrowsingAccessRowState(rowNode, inputNode, isAllowed) {
  rowNode.hidden = !isAllowed;
  rowNode.classList.toggle("hidden-row", !isAllowed);
  rowNode.setAttribute("aria-hidden", isAllowed ? "false" : "true");
  inputNode.disabled = !isAllowed;
};
