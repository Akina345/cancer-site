/* 第三批：档案（保存清单）/ 趋势卡 / 报告对比增强（示例 + 术语高亮） */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY_ARC = "cx-archive-v1";
  const KEY_TREND = "cx-trend-v1";

  function load(k, d) {
    try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
  }
  function save(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }
  function fmt(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  /* ============================== 档案 ============================== */
  const arcSave = $("#arc-save");
  const arcList = $("#arc-list");
  const arcTip = $("#arc-tip");

  function renderArchive() {
    if (!arcList) return;
    const list = load(KEY_ARC, []);
    if (!list.length) {
      arcList.innerHTML = `<p class="arc-empty">还没有存过清单。生成一份就诊清单后，点上面的「保存当前清单」。</p>`;
      return;
    }
    arcList.innerHTML = list
      .map(
        (it) => `<li class="arc-item">
        <div>
          <div class="arc-title">${it.title || "就诊清单"}<span class="arc-badge">${it.count} 条建议</span></div>
          <div class="arc-when">${fmt(it.ts)} · ${it.stage || ""} ${it.treat || ""}</div>
        </div>
        <div class="arc-ops">
          <button class="btn-ghost" type="button" data-open="${it.id}">重开</button>
          <button class="btn-ghost" type="button" data-del="${it.id}">删除</button>
        </div>
      </li>`
      )
      .join("");

    $$(".arc-item [data-open]", arcList).forEach((b) =>
      b.addEventListener("click", () => {
        const it = load(KEY_ARC, []).find((x) => String(x.id) === b.dataset.open);
        if (!it) return;
        const inner = $("#cl-inner");
        if (!inner) return;
        inner.innerHTML = it.html;
        if (window.__openChecklist) window.__openChecklist();
      })
    );
    $$(".arc-item [data-del]", arcList).forEach((b) =>
      b.addEventListener("click", () => {
        const rest = load(KEY_ARC, []).filter((x) => String(x.id) !== b.dataset.del);
        save(KEY_ARC, rest);
        renderArchive();
      })
    );
  }

  if (arcSave) {
    arcSave.addEventListener("click", () => {
      const inner = $("#cl-inner");
      const snap = window.__lastChecklist;
      if (!inner || !snap || !inner.innerHTML.trim()) {
        if (arcTip) arcTip.textContent = "还没有清单——先在上面的建议器里点「生成就诊清单」。";
        return;
      }
      const list = load(KEY_ARC, []);
      list.unshift({
        id: Date.now(),
        ts: Date.now(),
        title: snap.title || "就诊清单",
        stage: snap.stage,
        treat: snap.treat,
        count: (inner.innerHTML.match(/class="cl-rec"/g) || []).length,
        html: inner.innerHTML,
      });
      save(KEY_ARC, list.slice(0, 20));
      if (arcTip) arcTip.textContent = "已保存。复诊前从这份列表里「重开」就能看。";
      renderArchive();
    });
    renderArchive();
  }

  /* ============================== 趋势卡 ============================== */
  const tnMetric = $("#tn-metric");
  const tnRows = $("#tn-rows");
  const tnChart = $("#tn-chart");

  function trendAll() {
    return load(KEY_TREND, {});
  }
  function metricData() {
    const all = trendAll();
    return all[tnMetric.value] || [];
  }
  function setMetricData(rows) {
    const all = trendAll();
    all[tnMetric.value] = rows
      .filter((r) => r.d && String(r.v).trim() !== "")
      .sort((a, b) => a.d.localeCompare(b.d));
    save(KEY_TREND, all);
  }

  function renderTrend() {
    if (!tnRows) return;
    const rows = metricData();
    const pad = rows.length ? rows : [{ d: "", v: "" }];
    tnRows.innerHTML = pad
      .map(
        (r, i) => `<div class="tn-row">
        <input type="date" class="tn-date" data-i="${i}" value="${r.d || ""}" aria-label="日期" />
        <input type="number" step="0.1" class="tn-val" data-i="${i}" value="${r.v ?? ""}" placeholder="数值" aria-label="数值" />
        <span class="tn-unit">${(tnMetric.value.match(/（(.+)）/) || [, ""])[1]}</span>
      </div>`
      )
      .join("");

    $$(".tn-row input", tnRows).forEach((inp) => {
      inp.addEventListener("change", () => {
        const rows2 = $$(".tn-row", tnRows).map((row) => ({
          d: $(".tn-date", row).value,
          v: $(".tn-val", row).value,
        }));
        setMetricData(rows2);
        drawChart();
      });
    });

    drawChart();
  }

  function drawChart() {
    if (!tnChart) return;
    const rows = metricData();
    if (rows.length < 2) {
      tnChart.innerHTML = `<p class="tn-empty">至少填两次（日期 + 数值），才画得出线。</p>`;
      return;
    }
    const W = 560;
    const H = 160;
    const padL = 40;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const vals = rows.map((r) => Number(r.v));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const x = (i) => padL + (i * (W - padL - padR)) / (rows.length - 1);
    const y = (v) => padT + (1 - (v - min) / span) * (H - padT - padB);

    const pts = rows.map((r, i) => `${x(i).toFixed(1)},${y(Number(r.v)).toFixed(1)}`).join(" ");
    const dots = rows
      .map((r, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(Number(r.v)).toFixed(1)}" r="3.2" />`)
      .join("");
    const labels = rows
      .map((r, i) => `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${(r.d || "").slice(5)}</text>`)
      .join("");
    const first = vals[0];
    const last = vals[vals.length - 1];
    const delta = last - first;
    const arrow = delta > 0 ? "↑" : delta < 0 ? "↓" : "→";

    tnChart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="tn-svg" role="img" aria-label="${tnMetric.value} 趋势">
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" class="tn-axis" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" class="tn-axis" />
      <text x="${padL - 6}" y="${padT + 6}" text-anchor="end" class="tn-lab">${max}</text>
      <text x="${padL - 6}" y="${H - padB}" text-anchor="end" class="tn-lab">${min}</text>
      <polyline points="${pts}" class="tn-line" />
      <g class="tn-dots">${dots}</g>
      <g class="tn-labs">${labels}</g>
    </svg>
    <p class="tn-delta">${tnMetric.value}：${first} → ${last}（${arrow} ${Math.abs(delta).toFixed(1)}）</p>`;
  }

  if (tnMetric) {
    tnMetric.addEventListener("change", renderTrend);
    $("#tn-add") &&
      $("#tn-add").addEventListener("click", () => {
        const rows = metricData();
        rows.push({ d: "", v: "" });
        tnRows.insertAdjacentHTML(
          "beforeend",
          `<div class="tn-row"><input type="date" class="tn-date" aria-label="日期" /><input type="number" step="0.1" class="tn-val" placeholder="数值" aria-label="数值" /><span class="tn-unit"></span></div>`
        );
        renderTrend();
      });
    $("#tn-clear") &&
      $("#tn-clear").addEventListener("click", () => {
        const all = trendAll();
        delete all[tnMetric.value];
        save(KEY_TREND, all);
        renderTrend();
      });
    renderTrend();
  }

  /* ============================== 报告对比增强 ============================== */
  const cmpRun = $("#cmp-run");
  if (cmpRun && !$("#cmp-demo")) {
    const demo = document.createElement("button");
    demo.id = "cmp-demo";
    demo.type = "button";
    demo.className = "btn-ghost";
    demo.textContent = "填入示例";
    cmpRun.parentNode.insertBefore(demo, cmpRun.nextSibling);

    demo.addEventListener("click", () => {
      $("#cmp-a").value =
        "双肺纹理清晰。右肺上叶见磨玻璃结节，大小约 6mm，边界清。双肺散在少许条索影。纵隔淋巴结未见肿大。";
      $("#cmp-b").value =
        "双肺纹理清晰。右肺上叶磨玻璃结节，大小约 9mm，边缘见分叶，邻近胸膜牵拉。双肺散在条索影。纵隔见小淋巴结。左侧胸腔少量积液。";
      cmpRun.click();
    });
  }

  const cmpOut = $("#cmp-out");
  const TERMS = {
    磨玻璃: "密度像磨砂玻璃的浅淡影，比实性结节更早期，但部分会缓慢进展。",
    分叶: "结节边缘呈分瓣状，是不规则的征象之一，需结合大小与随访变化判断。",
    毛刺: "结节边缘的细短放射状影，恶性风险相对更高，医生会重点关注。",
    胸膜牵拉: "结节与胸膜之间的牵拉线，常见于慢性炎症或肿瘤纤维化。",
    结节: "影像上的小团块，多数是良性；看大小、密度、边缘与变化。",
    淋巴结: "免疫器官；报告说「未见肿大」通常是好消息，肿大需结合部位判断。",
    积液: "体腔内的液体；少量可能自行吸收，量多或伴症状要找原因。",
  };

  const TERM_KEYS = Object.keys(TERMS).sort((a, b) => b.length - a.length);
  const TERM_RE = new RegExp("(" + TERM_KEYS.join("|") + ")");

  function wrapTerms(node) {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const t = n.nodeValue;
        if (!TERM_RE.test(t)) return;
        const frag = document.createDocumentFragment();
        t.split(TERM_RE).forEach((p) => {
          if (!p) return;
          if (TERMS[p]) {
            const a = document.createElement("abbr");
            a.className = "rep-term";
            a.title = TERMS[p];
            a.textContent = p;
            frag.appendChild(a);
          } else {
            frag.appendChild(document.createTextNode(p));
          }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains("rep-term")) {
        wrapTerms(n);
      }
    });
  }

  function highlight() {
    if (!cmpOut) return;
    $$(".cmp-pair .old, .cmp-pair .now", cmpOut).forEach((el) => {
      if (el.dataset.hl) return;
      wrapTerms(el);
      el.dataset.hl = "1";
    });
  }

  if (cmpOut) {
    new MutationObserver(() => highlight()).observe(cmpOut, { childList: true });
  }
})();
