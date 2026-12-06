/* 第四批：入口向导 / 筛查收益图 / 误读练习 / 主诉卡 / 数据导出 */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY_PATH = "cx-path";
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    },
  };

  /* ============================== 入口向导 ============================== */
  const pathway = $("#pathway");
  if (pathway) {
    const apply = (p) => {
      if (!p || p === "all") {
        document.body.removeAttribute("data-path");
        $$(".pw-btn", pathway).forEach((b) => b.classList.toggle("is-on", b.dataset.path === "all"));
      } else {
        document.body.dataset.path = p;
        $$(".pw-btn", pathway).forEach((b) => b.classList.toggle("is-on", b.dataset.path === p));
      }
      store.set(KEY_PATH, p || "all");
    };

    $$(".pw-btn", pathway).forEach((b) =>
      b.addEventListener("click", () => {
        const p = b.dataset.path;
        apply(p);
        const target = p === "dx" ? "#what" : p === "followup" ? "#followup" : "#triage";
        const el = $(target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      })
    );

    const saved = store.get(KEY_PATH, "all");
    if (saved && saved !== "all") apply(saved);
    else apply("all");
  }

  /* ============================== 筛查收益图 ============================== */
  const bnChart = $("#bn-chart");
  if (bnChart) {
    const PREV = { low: 0.004, mid: 0.012, high: 0.024 };

    function renderBenefit() {
      const risk = $("#bn-risk").value;
      const sens = Number($("#bn-sens").value) / 100;
      const spec = Number($("#bn-spec").value) / 100;
      $("#bn-sens-out").textContent = Math.round(sens * 100) + "%";
      $("#bn-spec-out").textContent = Math.round(spec * 100) + "%";
      const prev = PREV[risk];
      const tp = Math.round(prev * sens * 1000);
      const fp = Math.round((1 - prev) * (1 - spec) * 1000);
      const od = Math.round(tp * 0.2);
      const max = Math.max(tp, fp, od, 1);
      const bar = (v, cls, label, note) => `
        <div class="bn-row ${cls}">
          <div class="bn-lab">${label}</div>
          <div class="bn-track"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></div>
          <div class="bn-val">${v}</div>
          <div class="bn-note2">${note}</div>
        </div>`;
      bnChart.innerHTML = `
        ${bar(tp, "ok", "真的检出早期癌", "这些人因为筛查受益")}
        ${bar(fp, "warn", "假阳性（白紧张）", "需要再做一次检查排除")}
        ${bar(od, "dim", "可能过度诊断", "查出来也不会影响他寿命的那部分")}
      `;
      $("#bn-note").textContent = `每 1000 人：约 ${tp} 人查出早期癌，${fp} 人虚惊一场，${od} 人可能属于过度诊断。把特异度往下拖，假阳性会明显变多——这就是「查得广」的代价。`;
    }

    $("#bn-risk").addEventListener("change", renderBenefit);
    $("#bn-sens").addEventListener("input", renderBenefit);
    $("#bn-spec").addEventListener("input", renderBenefit);
    renderBenefit();
  }

  /* ============================== 误读练习 ============================== */
  const quizBox = $("#quiz-box");
  if (quizBox) {
    const QS = [
      {
        q: "报告写「右肺上叶磨玻璃结节，大小约 6 mm，建议随访」。这句话该怎么读？",
        a: ["磨玻璃就是癌，赶紧手术", "6 mm 多半是观察，按建议复查", "完全不用管它"],
        right: 1,
        why: "磨玻璃结节是影像描述，不等于癌。6 mm 量级通常先按 3–6 个月复查，看它长不长、密度变不变。真正决定处理的是「变化」。",
      },
      {
        q: "复查时 CEA 6.8 ng/mL（参考值 < 5），这意味着复发吗？",
        a: ["一定复发", "不能单凭它判断，要看趋势和影像", "说明身体很好"],
        right: 1,
        why: "肿瘤标志物会受吸烟、炎症、检测方法影响。单次轻度升高说明不了复发，看的是连续几次的趋势，加上影像证据。",
      },
      {
        q: "报告写「纵隔见小淋巴结」，最可能是：",
        a: ["已经转移", "常见的影像所见，需要看大小和形态", "必须马上活检"],
        right: 1,
        why: "淋巴结「可见」很常见，医生看的是短径、形态、有没有融合。报告只写「见小淋巴结」，通常不是转移的同义词。",
      },
      {
        q: "PET-CT 上 SUVmax 3.2，能说明是恶性吗？",
        a: ["能，超过 2.5 就是癌", "不能，炎症也会摄取增高", "说明是良性"],
        right: 1,
        why: "2.5 是常被引用的参考线，不是诊断线。结核、炎症、感染都可能 SUV 升高，判读要结合形态、病史和随访。",
      },
      {
        q: "「两肺散在条索影」通常更像：",
        a: ["肿瘤播散", "陈旧性改变（纤维条索）", "急性肺炎"],
        right: 1,
        why: "条索影多是既往炎症留下的纤维化痕迹，稳定不变就没事。要紧的是「新出现」和「变化」，不是有没有条索。",
      },
    ];

    let answered = new Set();

    function renderQuiz() {
      quizBox.innerHTML = QS.map(
        (item, i) => `
        <div class="q-item" data-i="${i}">
          <p class="q-text"><span class="q-no">0${i + 1}</span>${item.q}</p>
          <div class="q-opts">
            ${item.a
              .map(
                (t, k) =>
                  `<button type="button" class="q-opt" data-i="${i}" data-k="${k}">${String.fromCharCode(65 + k)}. ${t}</button>`
              )
              .join("")}
          </div>
          <p class="q-why" hidden></p>
        </div>`
      ).join("");

      $$(".q-opt", quizBox).forEach((b) =>
        b.addEventListener("click", () => {
          const i = Number(b.dataset.i);
          const k = Number(b.dataset.k);
          if (answered.has(i)) return;
          answered.add(i);
          const item = QS[i];
          const wrap = $(`.q-item[data-i="${i}"]`, quizBox);
          $$(".q-opt", wrap).forEach((x, idx) => {
            x.disabled = true;
            if (idx === item.right) x.classList.add("is-right");
            if (idx === k && k !== item.right) x.classList.add("is-wrong");
          });
          const why = $(".q-why", wrap);
          why.hidden = false;
          why.innerHTML = `${k === item.right ? "对了。" : "不对。"}${item.why}`;
          $("#quiz-score").textContent = `${answered.size} / ${QS.length}`;
        })
      );
    }

    $("#quiz-reset").addEventListener("click", () => {
      answered = new Set();
      $("#quiz-score").textContent = `0 / ${QS.length}`;
      renderQuiz();
    });
    renderQuiz();
  }

  /* ============================== 主诉卡 ============================== */
  const stIn = $("#st-in");
  if (stIn) {
    const SYMPTOMS = ["咳嗽", "发热", "发烧", "胸痛", "腹痛", "头痛", "恶心", "呕吐", "腹泻", "便秘", "乏力", "消瘦", "头晕", "气短", "喘", "咳痰", "痰", "血丝", "咯血", "黑便", "便血", "尿血", "吞咽困难", "声音嘶哑", "盗汗", "包块", "肿块"];
    const URGENT = ["咯血", "血丝", "黑便", "便血", "尿血", "体重下降", "消瘦", "吞咽困难", "夜间盗汗", "持续发热", "发烧", "呼吸困难", "意识"];
    const TRIGGER = ["晚上", "夜间", "饭后", "活动后", "平卧", "早晨", "早上", "劳累", "受凉", "饭后", "睡前"];
    const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

    function durationOf(text) {
      const m = text.match(/([一二两三四五六七八九十\d]+)\s*(周|星期|礼拜|天|日|个月|月|年)/);
      if (!m) return "";
      const n = /^\d+$/.test(m[1]) ? m[1] : CN_NUM[m[1]] || m[1];
      return `${n} ${m[2]}`;
    }

    function build() {
      const text = stIn.value.trim();
      if (!text) return;
      const hit = (arr) => arr.filter((k) => text.includes(k));
      const dedupe = (arr) => arr.filter((k) => !arr.some((o) => o !== k && o.includes(k)));
      const sym = dedupe(Array.from(new Set(hit(SYMPTOMS))));
      let urg = dedupe(Array.from(new Set(hit(URGENT))));
      if (/体重[^。，、；]{0,6}(下降|掉|减轻|变轻)/.test(text) && !urg.includes("体重下降")) urg.push("体重下降");
      const trg = Array.from(new Set(hit(TRIGGER)));
      const dur = durationOf(text);

      const dept = /咳|痰|气短|喘|胸痛/.test(text)
        ? "呼吸内科（或胸外科）"
        : /腹|恶心|呕吐|腹泻|便秘|黑便|便血/.test(text)
        ? "消化内科"
        : /头痛|头晕|意识/.test(text)
        ? "神经内科"
        : /尿|腰/.test(text)
        ? "泌尿外科 / 肾内科"
        : "全科 / 内科门诊";

      $("#st-out").innerHTML = `
        <div class="st-card" id="st-card">
          <h4>主诉卡</h4>
          <p><b>主要不适</b>${sym.length ? sym.slice(0, 4).join("、") : "（未识别到典型症状词，建议直接口述给医生）"}</p>
          <p><b>持续多久</b>${dur || "（没写清，建议补上：几天 / 几周 / 几个月）"}</p>
          <p><b>加重情形</b>${trg.length ? trg.join("、") : "（没说清；可以补「什么时候更明显」）"}</p>
          <p><b>危险信号</b>${urg.length ? urg.join("、") : "未提到危险信号"}</p>
          <p><b>可以先挂</b>${dept}</p>
          <p class="st-orig"><b>原话</b>${text.replace(/</g, "&lt;")}</p>
        </div>
        <p class="disclaimer">这只是把描述整理成字段，不是诊断；危险信号明显或症状加重请直接就医。</p>
      `;
    }

    $("#st-run").addEventListener("click", build);
    $("#st-copy").addEventListener("click", () => {
      const card = $("#st-card");
      if (!card) return;
      const txt = Array.from(card.querySelectorAll("p"))
        .map((p) => p.textContent.replace(/\s+/g, " ").trim())
        .join("\n");
      navigator.clipboard?.writeText(txt).then(
        () => ($("#bk-note") ? null : null),
        () => {}
      );
      const tip = document.createElement("span");
      tip.className = "st-tip";
      tip.textContent = "已复制";
      card.appendChild(tip);
      setTimeout(() => tip.remove(), 1500);
    });
  }

  /* ============================== 导出 / 导入 ============================== */
  const bkExport = $("#bk-export");
  if (bkExport) {
    const KEYS = ["cx-archive-v1", "cx-trend-v1", "cx-path",
    "cx-family-v1",
    "cx-symptom-v1", "mi-theme"];

    bkExport.addEventListener("click", () => {
      const dump = { app: "cancer-site", version: 1, exportedAt: new Date().toISOString(), data: {} };
      KEYS.forEach((k) => {
        const v = localStorage.getItem(k);
        if (v !== null) dump.data[k] = v;
      });
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      const d = new Date();
      const p = (n) => String(n).padStart(2, "0");
      a.href = URL.createObjectURL(blob);
      a.download = `癌症科普站数据-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      $("#bk-note").textContent = "已导出。换设备时用「导入」把它读回来。";
    });

    $("#bk-file").addEventListener("change", (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const dump = JSON.parse(String(fr.result));
          if (!dump || !dump.data) throw new Error("格式不对");
          let n = 0;
          Object.entries(dump.data).forEach(([k, v]) => {
            if (KEYS.includes(k)) {
              localStorage.setItem(k, v);
              n++;
            }
          });
          $("#bk-note").textContent = `已导入 ${n} 项，刷新后生效。`;
          setTimeout(() => location.reload(), 900);
        } catch (err) {
          $("#bk-note").textContent = "这个文件读不出来——应该是本页导出的 JSON。";
        }
      };
      fr.readAsText(f);
    });
  }
})();
