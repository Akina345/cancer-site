/* 家族史家系图 + 症状日记
   只在本机 localStorage 里存；不上传、不诊断。 */
(function () {
  "use strict";

  const K_FAM = "cx-family-v1";
  const K_DIA = "cx-symptom-v1";

  const $ = (id) => document.getElementById(id);
  const load = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? d : v;
    } catch (e) {
      return d;
    }
  };
  const save = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  };

  /* ============================ 家族史 ============================ */


  /* 按一级亲属的确诊年龄估算起始年龄与间隔（简化，仅作提示） */
  function famRisk(list) {
    const first = list.filter((r) => ["parent", "sibling", "child"].includes(r.rel));
    const hit = first.filter((r) => (CANCERS.find((c) => c.v === r.type) || {}).check);
    if (!hit.length) return null;
    const ages = hit.map((r) => Number(r.age)).filter((a) => a > 0);
    const minAge = ages.length ? Math.min.apply(null, ages) : null;
    const start = minAge ? Math.max(30, Math.min(40, minAge - 10)) : 40;
    const interval = minAge && minAge < 50 ? 5 : 5;
    return {
      start: start,
      interval: interval,
      minAge: minAge,
      early: !!(minAge && minAge < 50),
      count: hit.length,
    };
  }

  const RELS = [
    { v: "grandparent", label: "祖父母 / 外祖父母", row: 0, sex: "any" },
    { v: "parent", label: "父母", row: 1, sex: "any" },
    { v: "uncle", label: "叔伯姑姨", row: 1, sex: "any" },
    { v: "sibling", label: "兄弟姐妹", row: 2, sex: "any" },
    { v: "self", label: "本人", row: 2, sex: "any" },
    { v: "child", label: "子女", row: 3, sex: "any" },
    { v: "other", label: "其他亲属", row: 1, sex: "any" },
  ];

  const CANCERS = [
    { v: "colorectal", label: "结直肠癌", check: true },
    { v: "breast", label: "乳腺癌", check: true },
    { v: "ovary", label: "卵巢癌", check: true },
    { v: "prostate", label: "前列腺癌", check: true },
    { v: "pancreas", label: "胰腺癌", check: true },
    { v: "stomach", label: "胃癌", check: false },
    { v: "lung", label: "肺癌", check: false },
    { v: "liver", label: "肝癌", check: false },
    { v: "other", label: "其他", check: false },
  ];

  let fam = load(K_FAM, []);

  function famSave() {
    save(K_FAM, fam);
    renderFam();
  }

  function famAdd() {
    const rel = $("fam-rel").value;
    const type = $("fam-type").value;
    const sexSel = $("fam-sex");
    const sex = sexSel ? sexSel.value : "any";
    const ageRaw = $("fam-age").value;
    const age = ageRaw === "" ? null : Math.max(0, Math.min(110, parseInt(ageRaw, 10)));
    if (!rel || !type) return;
    fam.push({ id: "f" + Date.now().toString(36), rel, type, age, sex });
    $("fam-age").value = "";
    famSave();
  }

  function el(tag, attrs, text) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  function shortName(type) {
    const m = { colorectal: "结直肠", breast: "乳腺", ovary: "卵巢", prostate: "前列腺", pancreas: "胰腺", stomach: "胃", lung: "肺", liver: "肝", other: "其他" };
    return m[type] || "其他";
  }

  const ROW_Y = [54, 124, 196, 268];

  function renderFam() {
    const box = $("fam-canvas");
    if (!box) return;
    box.innerHTML = "";

    const svg = el("svg", { viewBox: "0 0 560 320", role: "img", "aria-label": "家族史家系图" });
    const g = el("g", {});
    svg.appendChild(g);

    // 按行分组
    const rows = [[], [], [], []];
    rows[2].push({ rel: "self", type: null, self: true });

    fam.forEach((r) => {
      const meta = RELS.find((x) => x.v === r.rel) || RELS[6];
      rows[meta.row].push(r);
    });

    const pos = [];
    rows.forEach((list, ri) => {
      const n = list.length;
      const gap = 96;
      const total = (n - 1) * gap;
      list.forEach((item, i) => {
        const x = 280 - total / 2 + i * gap;
        const y = ROW_Y[ri];
        const affected = !!item.type;

        // 性别：本人跟筛查器；其余看录入时选的值
        let isMale;
        if (item.self) {
          const s = $("tr-sex");
          isMale = !(s && s.value === "female");
        } else if (item.sex === "male") {
          isMale = true;
        } else if (item.sex === "female") {
          isMale = false;
        } else {
          isMale = i % 2 === 0;
        }

        const size = 14;
        let node;
        if (isMale) node = el("rect", { x: x - size, y: y - size, width: size * 2, height: size * 2, rx: 3 });
        else node = el("circle", { cx: x, cy: y, r: size });
        node.setAttribute("class", "pg-node" + (affected ? " is-affected" : "") + (item.self ? " is-self" : ""));
        g.appendChild(node);

        if (item.self) {
          g.appendChild(el("text", { x, y: y + 4, "text-anchor": "middle", class: "pg-me" }, "我"));
        } else if (affected) {
          g.appendChild(el("text", { x, y: y + 4, "text-anchor": "middle", class: "pg-mark" }, shortName(item.type)));
        }

        const relShort = { grandparent: "祖辈", parent: "父母", uncle: "旁系", sibling: "同胞", child: "子女", other: "亲属" };
        if (!item.self) {
          g.appendChild(el("text", { x, y: y - size - 9, "text-anchor": "middle", class: "pg-rel" }, relShort[item.rel] || "亲属"));
        }
        if (item.age != null) {
          g.appendChild(el("text", { x, y: y + size + 16, "text-anchor": "middle", class: "pg-age" }, "确诊 " + item.age + " 岁"));
        }

        pos.push({ x, y, row: ri, item });
      });
    });

    // 同辈（旁系）之间的虚线，表示兄弟姐妹关系
    for (let r = 0; r < ROW_Y.length; r++) {
      if (r === 2) continue;
      const same = pos.filter((p) => p.row === r && !p.item.self);
      for (let k = 1; k < same.length; k++) {
        const a = same[k - 1], b = same[k];
        g.appendChild(el("line", {
          x1: a.x + 26, y1: a.y, x2: b.x - 26, y2: b.y,
          class: "pg-link", "stroke-dasharray": "3 3", opacity: "0.55",
        }));
      }
    }

    // 连线：祖辈→父母、父母→本人/同胞、本人→子女
    const byRow = [[], [], [], []];
    pos.forEach((p) => byRow[p.row].push(p));
    function connect(fromY, toY) {
      const from = byRow[fromY];
      const to = byRow[toY];
      if (!from.length || !to.length) return;
      const fx = from[Math.floor(from.length / 2)].x;
      const ty = to[Math.floor(to.length / 2)].x;
      const midY = (fromY + toY) / 2 + ROW_Y[0] - ROW_Y[0];
      const y1 = ROW_Y[fromY] + 18;
      const y2 = ROW_Y[toY] - 18;
      const mid = (y1 + y2) / 2;
      g.appendChild(el("path", { d: `M${fx} ${y1} V${mid} H${ty} V${y2}`, class: "pg-link" }));
    }
    if (byRow[0].length && byRow[1].length) connect(0, 1);
    if (byRow[1].length && byRow[2].length) connect(1, 2);
    if (byRow[2].length && byRow[3].length) connect(2, 3);

    box.appendChild(svg);

    // 结论
    const firstDegree = fam.filter((r) => ["parent", "sibling", "child"].includes(r.rel));
    const hit = firstDegree.filter((r) => (CANCERS.find((c) => c.v === r.type) || {}).check);
    const early = hit.filter((r) => r.age != null && r.age < 50);
    let text = "";
    if (!fam.length) {
      text = "还没有记录。点上面的「加入家系」，把你记得的亲属一条条加进来——记不清年龄可以先空着。";
    } else if (hit.length) {
      text =
        "一级亲属中有 " +
        hit.length +
        " 例相关癌种（" +
        hit.map((r) => shortName(r.type)).join("、") +
        "）。筛查器里的「直系亲属病史」应填「有」" +
        (early.length ? "；因有 50 岁前确诊者，按常见做法可比家族最早确诊年龄提前 10 年开始筛查。" : "，通常建议比一般人群更早开始、间隔更短。");
      const rk = famRisk(fam);
      window.__famStart = rk ? rk.start : null;
      if (rk) {
        text +=
          (rk.minAge ? "按家系图估算：建议 " + rk.start + " 岁起、约每 " + rk.interval + " 年一次（最早确诊 " + rk.minAge + " 岁 − 10 年，且不晚于 40 岁）。" : "按家系图估算：建议 40 岁起（确诊年龄未知，按一般家族史处理）。") +
          "不同癌种指南略有差异，是否加做遗传咨询请与医生讨论。";
      }
    } else {
      text = "目前没记录到一级亲属的相关癌种。若不确定长辈情况，筛查器里选「不确定」比选「无」诚实。";
    }
    $("fam-read").textContent = text;
  }

  function famApply() {
    const sel = $("tr-fam");
    if (!sel) return;
    const firstDegree = fam.filter((r) => ["parent", "sibling", "child"].includes(r.rel));
    const hit = firstDegree.some((r) => (CANCERS.find((c) => c.v === r.type) || {}).check);
    sel.value = fam.length && !hit ? (firstDegree.length ? "no" : "unknown") : hit ? "yes" : "no";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    const target = $("triage");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function famInit() {
    if (!$("fam-canvas")) return;
    const rel = $("fam-rel");
    if (rel && !rel.options.length) {
      RELS.forEach((r) => rel.appendChild(new Option(r.label, r.v)));
    }
    const sx = $("fam-sex");
    if (sx && !sx.options.length) {
      [["any", "不确定"], ["male", "男"], ["female", "女"]].forEach((o) => sx.appendChild(new Option(o[1], o[0])));
    }
    const tp = $("fam-type");
    if (tp && !tp.options.length) {
      CANCERS.forEach((c) => tp.appendChild(new Option(c.label, c.v)));
    }
    famAddBound();
    const add = $("fam-add");
    if (add) add.addEventListener("click", famAdd);
    const clr = $("fam-clear");
    if (clr) clr.addEventListener("click", function () {
      if (!fam.length) return;
      fam = [];
      famSave();
    });
    const ap = $("fam-apply");
    if (ap) ap.addEventListener("click", famApply);
    const sex = $("tr-sex");
    if (sex) sex.addEventListener("change", renderFam);
    renderFam();
  }

  function famAddBound() {}

  /* ============================ 症状日记 ============================ */

  const SYMS = ["咳嗽", "体重下降", "疼痛", "乏力", "食欲下降", "咯血", "发热"];

  let dia = load(K_DIA, []);

  function diaSave() {
    save(K_DIA, dia);
    renderDia();
  }

  function today() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function diaAdd() {
    const d = $("d-date").value || today();
    const sym = $("d-sym").value;
    const lv = Math.max(1, Math.min(5, parseInt($("d-lv").value, 10) || 1));
    const note = ($("d-note").value || "").trim();
    dia.push({ id: "s" + Date.now().toString(36), d, sym, lv, note });
    dia.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    $("d-note").value = "";
    diaSave();
  }

  function renderDia() {
    const box = $("d-chart");
    const list = $("d-list");
    if (!box || !list) return;

    box.innerHTML = "";
    if (!dia.length) {
      box.innerHTML = '<p class="d-empty">还没有记录。今天有症状就记一条；没有就不用记——空着也是一种数据。</p>';
      list.innerHTML = "";
      return;
    }

    const W = 560, H = 200, padL = 30, padR = 16, padT = 22, padB = 34;
    const dates = dia.map((r) => r.d);
    const iw = (W - padL - padR) / Math.max(1, dates.length - 1);
    const yOf = (lv) => padT + (1 - (lv - 1) / 4) * (H - padT - padB);
    const xOf = (i) => padL + i * iw;

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "症状程度趋势" });
    for (let lv = 1; lv <= 5; lv++) {
      const y = yOf(lv);
      svg.appendChild(el("line", { x1: padL, y1: y, x2: W - padR, y2: y, class: lv === 1 ? "d-axis" : "d-grid" }));
      svg.appendChild(el("text", { x: padL - 8, y: y + 4, "text-anchor": "end", class: "d-tick" }, String(lv)));
    }
    const pts = dia.map((r, i) => `${xOf(i)},${yOf(r.lv)}`).join(" ");
    svg.appendChild(el("polyline", { points: pts, class: "d-line" }));
    dia.forEach((r, i) => {
      const c = el("circle", { cx: xOf(i), cy: yOf(r.lv), r: 4.5, class: "d-dot" });
      const title = el("title", {}, r.d + " · " + r.sym + " " + r.lv + "/5" + (r.note ? " · " + r.note : ""));
      c.appendChild(title);
      svg.appendChild(c);
      if (i === 0 || i === dia.length - 1 || dia.length <= 6) {
        svg.appendChild(el("text", { x: xOf(i), y: H - 12, "text-anchor": "middle", class: "d-tick" }, r.d.slice(5)));
      }
    });
    box.appendChild(svg);

    // 连续/反复提醒
    const span = {};
    dia.forEach((r) => {
      span[r.sym] = span[r.sym] || { first: r.d, last: r.d, n: 0 };
      span[r.sym].first = r.d < span[r.sym].first ? r.d : span[r.sym].first;
      span[r.sym].last = r.d > span[r.sym].last ? r.d : span[r.sym].last;
      span[r.sym].n++;
    });
    const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
    const alarm = Object.keys(span).filter((k) => span[k].n >= 2 && days(span[k].first, span[k].last) >= 14);

    const tip = document.createElement("p");
    tip.className = "d-tip";
    tip.textContent = alarm.length
      ? "记录里「" + alarm.join("、") + "」跨了两周以上还在——这种情形建议去门诊，不要继续等。"
      : "目前记录没有跨两周的持续症状。持续三周以上、或出现咯血／不明原因体重下降，直接去门诊。";
    box.appendChild(tip);

    list.innerHTML = "";
    dia.slice().reverse().forEach((r) => {
      const row = document.createElement("div");
      row.className = "d-item";
      row.innerHTML =
        '<span class="d-date">' + r.d + "</span>" +
        '<span class="d-sym">' + r.sym + "</span>" +
        '<span class="d-lv">' + r.lv + "/5</span>" +
        (r.note ? '<span class="d-note">' + r.note + "</span>" : "") +
        '<button class="d-del" type="button" data-id="' + r.id + '" aria-label="删除这条记录">删除</button>';
      list.appendChild(row);
    });
    list.querySelectorAll(".d-del").forEach((b) =>
      b.addEventListener("click", function () {
        dia = dia.filter((r) => r.id !== b.getAttribute("data-id"));
        diaSave();
      })
    );
  }

  function diaToStory() {
    const ta = $("st-in");
    if (!ta) return;
    if (!dia.length) {
      ta.value = "（先去上面的症状日记记几条，这里会自动整理成大白话。）";
    } else {
      const recent = dia.slice(-5);
      const parts = recent.map((r) => r.sym + "（" + r.d.slice(5) + "，" + r.lv + "/5" + (r.note ? "，" + r.note : "") + "）");
      ta.value = "最近记的：" + parts.join("；") + "。";
    }
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    const b = $("st-build");
    if (b) b.click();
    const target = $("story");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function diaInit() {
    if (!$("d-chart")) return;
    const sel = $("d-sym");
    if (sel && !sel.options.length) SYMS.forEach((s) => sel.appendChild(new Option(s, s)));
    const dt = $("d-date");
    if (dt && !dt.value) dt.value = today();
    const add = $("d-add");
    if (add) add.addEventListener("click", diaAdd);
    const clr = $("d-clear");
    if (clr) clr.addEventListener("click", function () {
      if (!dia.length) return;
      dia = [];
      diaSave();
    });
    const to = $("d-to-story");
    if (to) to.addEventListener("click", diaToStory);
    renderDia();
  }

  function init() {
    famInit();
    diaInit();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
