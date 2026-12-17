/**
 * ScamShield MY entry point — 4-tab controller & cross-module orchestration.
 */

import { initRadarTab } from "./radar-ui.js";
import { initBenfordRocTab } from "./benford-roc-ui.js";
import { initAgentTab } from "./agent-ui.js";
import { initFraudSQLTab } from "./sql-ui.js";

function createTabController() {
  const buttons = document.querySelectorAll(".nav-tab");
  const panels = document.querySelectorAll(".tab-panel");

  function switchTab(target) {
    buttons.forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    panels.forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${target}`);
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  return { switchTab };
}

document.addEventListener("DOMContentLoaded", () => {
  const { switchTab } = createTabController();
  initRadarTab();
  const benfordApi = initBenfordRocTab();
  initAgentTab({ switchTab, benfordApi });
  initFraudSQLTab();
});
