/* 第二批：研究卡 / 报告对比器 / 复查日历导出 .ics */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ============================== 研究卡 ============================== */
  const KIND = { journal: "期刊", review: "综述", report: "报道", registry: "注册库" };

  function renderRefs() {
    const host = $("#ref-cards");
    if (!host || !window.REFS) return;
    host.innerHTML = window.REFS.map(
      (r) => `<article class="ref-card">
      <button class="ref-head" type="button" aria-expanded="false">
        <span class="ref-no">${String(r.n).padStart(2, "0")}</span>
        <span>
          <span class="ref-title">${r.title}</span>
          <span class="ref-meta">
            <span class="ref-kind k-${r.kind}">${KIND[r.kind] || r.kind}</span>
            <span>${r.org}</span>
            <span>${r.year}</span>
            <span>${r.design}</span>
          </span>
        </span>
        <span class="ref-caret">›</span>
      </button>
      <div class="ref-body">
        <dl>
          <dt>英文</dt><dd>${r.en}</dd>
          <dt>样本</dt><dd>${r.size}</dd>
          <dt>结果</dt><dd>${r.result}</dd>
          <dt>局限</dt><dd>${r.limits}</dd>
          <dt>意义</dt><dd>${r.why}</dd>
        </dl>
        ${r.url ? `<a class="ref-link" href="${r.url}" target="_blank" rel="noopener">查看原文 / 报道 ↗</a>` : `<span class="ref-note"></span>`}
      </div>
    </article>`
    ).join("");

    $$(".ref-head", host).forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".ref-card");
        const open = card.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
      });
    });

    // 正文里的 [1]–[4] 上标：补齐 title，点一下直接展开对应研究卡
    const cards = $$(".ref-card", host);
    $$(".cite").forEach((sup) => {
      const n = Number(sup.dataset.ref);
      const ref = window.REFS.find((r) => r.n === n);
      const card = cards[n - 1];
      if (ref) sup.title = `[${n}] ${ref.title} · ${ref.result.slice(0, 80)}…`;
      if (!card) return;
      sup.addEventListener("click", (e) => {
        e.preventDefault();
        card.classList.add("is-open");
        const btn = $(".ref-head", card);
        if (btn) btn.setAttribute("aria-expanded", "true");
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.add("is-flash");
        setTimeout(() => card.classList.remove("is-flash"), 1600);
      });
    });
  }
  renderRefs();

  /* ============================== 报告对比器 ============================== */
  const taA = $("#cmp-a");
  const taB = $("#cmp-b");
  const cmpOut = $("#cmp-out");

  const KEYWORDS = ["磨玻璃", "结节", "肿块", "占位", "淋巴结", "积液", "钙化", "增厚", "不张", "囊肿"];

  function splitSentences(text) {
    return text
      .split(/[\n。；;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);
  }

  function sizesOf(s) {
    const out = [];
    const re = /(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米)/gi;
    let m;
    while ((m = re.exec(s))) {
      let v = parseFloat(m[1]);
      if (/cm|厘米/i.test(m[2])) v *= 10;
      out.push(v);
    }
    return out;
  }

  function keywordOf(s) {
    return KEYWORDS.find((k) => s.includes(k)) || "";
  }

  function lcs(a, b) {
    // 最长公共子串长度（≥3 才算同一处病灶）
    let best = 0;
    const dp = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      let prev = 0;
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j];
        dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : 0;
        if (dp[j] > best) best = dp[j];
        prev = tmp;
      }
    }
    return best;
  }

  function compare() {
    const A = splitSentences(taA.value);
    const B = splitSentences(taB.value);
    if (!A.length || !B.length) {
      cmpOut.innerHTML = `<p class="cmp-empty">两边都贴点内容再比——至少要有两次报告的关键句。</p>`;
      return;
    }

    const used = new Set();
    const items = [];

    B.forEach((sb) => {
      let bestI = -1;
      let bestScore = 0;
      A.forEach((sa, i) => {
        if (used.has(i)) return;
        const score = lcs(sa, sb);
        if (score > bestScore) {
          bestScore = score;
          bestI = i;
        }
      });

      const kb = keywordOf(sb);
      const matched = bestScore >= 3;
      if (matched) used.add(bestI);

      const sa = matched ? A[bestI] : "";
      const oldSizes = matched ? sizesOf(sa) : [];
      const newSizes = sizesOf(sb);
      const o = oldSizes.length ? Math.max(...oldSizes) : null;
      const n = newSizes.length ? Math.max(...newSizes) : null;

      let type = "same";
      if (!matched) type = "new";
      else if (o !== null && n !== null) type = n > o + 0.4 ? "up" : n < o - 0.4 ? "down" : "same";

      if (type === "same" && !matched) return;

      items.push({ type, key: kb, oldText: sa, newText: sb, oldSize: o, newSize: n });
    });

    A.forEach((sa, i) => {
      if (used.has(i)) return;
      const kw = keywordOf(sa);
      const sizes = sizesOf(sa);
      items.push({ type: "gone", key: kw, oldText: sa, newText: "", oldSize: sizes.length ? Math.max(...sizes) : null, newSize: null });
    });

    const count = { up: 0, down: 0, new: 0, gone: 0, same: 0 };
    items.forEach((it) => count[it.type]++);

    const label = { up: "变大", down: "变小", new: "新增", gone: "消失", same: "基本一致" };
    const chips = Object.keys(count)
      .filter((k) => count[k] > 0)
      .map((k) => `<span class="cmp-chip ${k}">${label[k]} ${count[k]}</span>`)
      .join("");

    const rows = items
      .filter((it) => it.type !== "same" || it.oldSize !== null)
      .map(
        (it) => `<div class="cmp-item">
        <h5>${it.key || "相关描述"} · <span class="cmp-chip ${it.type}">${label[it.type]}</span>${
          it.oldSize !== null || it.newSize !== null
            ? `<span class="cmp-note">${it.oldSize ?? "—"} → ${it.newSize ?? "—"} mm</span>`
            : ""
        }</h5>
        <div class="cmp-pair">
          <div class="old">上次：${it.oldText || "（无对应描述）"}</div>
          <div class="now">这次：${it.newText || "（本次报告中未再出现）"}</div>
        </div>
      </div>`
      )
      .join("");

    cmpOut.innerHTML = `<div class="cmp-sum">${chips || '<span class="cmp-chip">没有检出可比的差异</span>'}</div>${rows}
      <p class="cmp-note">比对只看文字里的数字与关键词；报告写法不同、同一处病灶换了描述，都可能判错。</p>`;
  }

  if (cmpOut) {
    $("#cmp-run") && $("#cmp-run").addEventListener("click", compare);
    $("#cmp-clear") &&
      $("#cmp-clear").addEventListener("click", () => {
        taA.value = "";
        taB.value = "";
        cmpOut.innerHTML = "";
      });
    [taA, taB].forEach((t) => t && t.addEventListener("input", () => (cmpOut.innerHTML = "")));
  }

  /* ============================== 复查日历 → .ics ============================== */
  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function icsDate(d) {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }
  function addMonths(base, m) {
    const d = new Date(base.getTime());
    d.setMonth(d.getMonth() + m);
    return d;
  }

  const FU_PLAN = [
    { m: 3, t: "随访 1：病史+体检、肿瘤标志物、按瘤种影像" },
    { m: 6, t: "随访 2：同上，对照上次看趋势" },
    { m: 12, t: "随访 3：年度评估（是否加全身影像听医生的）" },
    { m: 18, t: "随访 4：影像+标志物" },
    { m: 24, t: "随访 5：两年节点" },
    { m: 36, t: "随访 6：间隔放宽到 6–12 个月" },
    { m: 48, t: "随访 7" },
    { m: 60, t: "随访 8：五年节点，之后每年一次" },
  ];

  function downloadICS() {
    const stage = $("#fu-stage") ? $("#fu-stage").value : "";
    const treat = $("#fu-treat") ? $("#fu-treat").value : "";
    const now = new Date();
    const stamp = `${icsDate(now)}T${pad(now.getHours())}${pad(now.getMinutes())}00`;
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//cancer-site//follow-up//CN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];
    FU_PLAN.forEach((p, i) => {
      const d = addMonths(now, p.m);
      lines.push(
        "BEGIN:VEVENT",
        `UID:fu-${icsDate(now)}-${i}@cancer-site`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(d)}`,
        `SUMMARY:复查提醒（${stage} 期 · ${treat === "surgery" ? "术后" : treat === "radio" ? "放疗后" : "治疗中"}）`,
        `DESCRIPTION:${p.t}。提醒：具体项目与时间以主管医生方案为准。`,
        "BEGIN:VALARM",
        "TRIGGER:-P7D",
        "ACTION:DISPLAY",
        "DESCRIPTION:一周后复查",
        "END:VALARM",
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `复查提醒-${icsDate(now)}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  const icsBtn = $("#fu-ics");
  if (icsBtn) icsBtn.addEventListener("click", downloadICS);
})();
