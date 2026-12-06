/* ============================================================
   医学信息学与癌症 — 交互与动效
   - 背景：轻量粒子网络（模拟数据连接）
   - 滚动：进度条 / 导航高亮 / 元素入场 / 数字递增 / 进度条填充
   - 分期：点击切换说明
   - 主题：亮暗切换（记忆到 localStorage）
   ============================================================ */
(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------------- 主题 ---------------- */
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("mi-theme");
  if (savedTheme) root.dataset.theme = savedTheme;

  $("#theme-btn")?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("mi-theme", next);
    drawCanvas(true);
  });

  /* ---------------- 背景粒子网络 ---------------- */
  const canvas = $("#bg-canvas");
  const ctx = canvas?.getContext("2d");
  let width = 0;
  let height = 0;
  let dots = [];
  let raf = null;
  let dpr = 1;

  function palette() {
    const dark = root.dataset.theme !== "light";
    return {
      dot: dark ? "rgba(148, 197, 255, 0.55)" : "rgba(20, 80, 130, 0.45)",
      line: dark ? "rgba(45, 212, 191," : "rgba(15, 158, 140,",
    };
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);

    const density = width < 700 ? 34 : width < 1200 ? 58 : 78;
    dots = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
      r: Math.random() * 1.4 + 0.6,
    }));
    drawCanvas(true);
  }

  function drawCanvas(once = false) {
    if (!ctx) return;
    const { dot, line } = palette();
    ctx.clearRect(0, 0, width, height);

    // 连线：距离越近越亮
    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) {
        const a = dots[i];
        const b = dots[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist2 = dx * dx + dy * dy;
        const max = 150 * 150;
        if (dist2 < max) {
          const alpha = (1 - dist2 / max) * 0.16;
          ctx.strokeStyle = `${line}${alpha})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    ctx.fillStyle = dot;
    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (once) return;
  }

  function tick() {
    for (const d of dots) {
      d.x += d.vx;
      d.y += d.vy;
      if (d.x < -20) d.x = width + 20;
      if (d.x > width + 20) d.x = -20;
      if (d.y < -20) d.y = height + 20;
      if (d.y > height + 20) d.y = -20;
    }
    drawCanvas();
    raf = requestAnimationFrame(tick);
  }

  if (canvas && ctx && !reduced) {
    resize();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = null;
      } else if (!raf) {
        tick();
      }
    });
    tick();
  }

  /* ---------------- 滚动进度 + 导航状态 ---------------- */
  const nav = $("#nav");
  const progress = $("#scroll-progress");
  const sections = $$("main section[id]");
  const navLinks = $$(".nav-links a");

  function onScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? window.scrollY / max : 0;
    if (progress) progress.style.width = `${Math.min(ratio * 100, 100)}%`;
    nav?.classList.toggle("is-stuck", window.scrollY > 8);

    // 当前区块高亮
    let current = "";
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.35 && rect.bottom > window.innerHeight * 0.35) {
        current = sec.id;
      }
    }
    for (const link of navLinks) {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${current}`);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------------- 数字递增 ---------------- */
  function animateCount(el) {
    const to = parseFloat(el.dataset.to || "0");
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const suffix = el.dataset.suffix || "";
    const duration = 1400;
    const start = performance.now();

    function frame(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = to * eased;
      el.textContent = value.toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = to.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- 入场观察 ---------------- */
  const revealTargets = $$(".reveal, [data-reveal], .hero-title, .pipe-card, .card, .flow");

  if (reduced) {
    revealTargets.forEach((el) => el.classList.add("is-in"));
    $$(".count").forEach((el) => {
      const to = parseFloat(el.dataset.to || "0");
      const decimals = parseInt(el.dataset.decimals || "0", 10);
      el.textContent = to.toFixed(decimals) + (el.dataset.suffix || "");
    });
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          el.classList.add("is-in");
          if (el.classList.contains("count")) animateCount(el);
          io.unobserve(el);
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" }
    );

    revealTargets.forEach((el) => io.observe(el));
    $$(".count").forEach((el) => io.observe(el));

    // 首屏标题立即入场
    requestAnimationFrame(() => $(".hero-title")?.classList.add("is-in"));
  }

  /* ---------------- 分期交互 ---------------- */
  const stageCopy = {
    1: {
      h: "I 期：窗口最大的位置",
      p: "影像上往往只是一个结节或一处增厚。此时手术切除有可能实现治愈——前提是它先被看见。绝大多数癌症的预后差异，就分叉在这个“看见”上。",
    },
    2: {
      h: "II 期：开始需要判断取舍",
      p: "肿瘤稍大，或已有局部侵犯。治疗开始需要权衡：切多大范围、要不要先做全身治疗、功能保留到什么程度。这个阶段的每一次选择，都会写进预后。",
    },
    3: {
      h: "III 期：把“不可切”变成“可切”",
      p: "局部晚期是信息学与外科配合最紧的位置：新辅助治疗缩小肿瘤、清除微转移灶，影像与病理共同判断“现在能不能切、切到什么边界”。",
    },
    4: {
      h: "IV 期：目标从清除转向共存",
      p: "已经远处转移，全身治疗成为主力。此阶段的胜负手不是“切干净”，而是把病压成可以长期共存的慢性状态——疗效评估、耐药监测、副作用管理，全是数据活。",
    },
  };

  const stageWrap = $("#stage");
  const stageDetail = $("#stage-detail");

  stageWrap?.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".stage-item");
    if (!btn) return;
    const id = btn.dataset.stage;
    $$(".stage-item", stageWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
    const copy = stageCopy[id];
    if (!copy || !stageDetail) return;
    stageDetail.style.opacity = "0";
    setTimeout(() => {
      stageDetail.innerHTML = `<h3>${copy.h}</h3><p>${copy.p}</p>`;
      stageDetail.style.opacity = "1";
    }, 160);
  });

  /* ---------------- 卡片动效：进度条填充 ---------------- */
  const barCards = $$(".pipe-card, .card, .flow");
  if (!reduced) {
    const io2 = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io2.unobserve(e.target);
          }
        }
      },
      { threshold: 0.25 }
    );
    barCards.forEach((c) => io2.observe(c));
  }

  /* ============================================================
     v2 追加：演示模式 / TNM 交互 / 六癌同片 / 路径折叠 / 证据跳转
     ============================================================ */

  /* ---------------- 演示模式 ---------------- */
  const deckAll = () => $$(".hero, main > section.section");
  let deckSections = deckAll();
  function refreshDeckSections() {
    deckSections = deckAll().filter((sec) => getComputedStyle(sec).display !== "none");
  }
  const deckBtn = $("#deck-btn");
  const deckPage = $("#deck-page");
  const deckHud = $("#deck-hud");

  function deckIndex() {
    const mid = window.scrollY + window.innerHeight * 0.4;
    let idx = 0;
    deckSections.forEach((sec, i) => {
      if (sec.offsetTop <= mid) idx = i;
    });
    return idx;
  }

  function updateDeckHud() {
    if (!deckHud) return;
    const i = deckIndex();
    const total = deckSections.length;
    deckPage.textContent = `${String(i + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  }

  function goDeck(dir) {
    const i = Math.max(0, Math.min(deckSections.length - 1, deckIndex() + dir));
    deckSections[i].scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  function toggleDeck(force) {
    const on = typeof force === "boolean" ? force : !root.classList.contains("deck");
    root.classList.toggle("deck", on);
    if (deckBtn) {
      deckBtn.setAttribute("aria-pressed", String(on));
      deckBtn.classList.toggle("is-on", on);
    }
    deckHud?.setAttribute("aria-hidden", String(!on));
    refreshDeckSections();
    if (on) {
      updateDeckHud();
      const mid = window.scrollY + window.innerHeight * 0.4;
      let target = deckSections[0];
      deckSections.forEach((sec) => {
        if (sec.offsetTop <= mid) target = sec;
      });
      target?.scrollIntoView({ behavior: "auto", block: "start" });
    }
  }

  deckBtn?.addEventListener("click", () => toggleDeck());

  refreshDeckSections();
  if (root.classList.contains("deck")) updateDeckHud();

  window.addEventListener(
    "keydown",
    (ev) => {
      const tag = (ev.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || ev.target.isContentEditable) return;

      if (ev.key === "p" || ev.key === "P") {
        toggleDeck();
        return;
      }
      if (!root.classList.contains("deck")) return;

      if (ev.key === "Escape") {
        toggleDeck(false);
        return;
      }
      if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(ev.key)) {
        ev.preventDefault();
        goDeck(1);
      } else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(ev.key)) {
        ev.preventDefault();
        goDeck(-1);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        deckSections[0].scrollIntoView({ behavior: "smooth" });
      } else if (ev.key === "End") {
        ev.preventDefault();
        deckSections[deckSections.length - 1].scrollIntoView({ behavior: "smooth" });
      }
    },
    { passive: false }
  );

  window.addEventListener("scroll", () => {
    if (root.classList.contains("deck")) updateDeckHud();
  }, { passive: true });

  /* ---------------- TNM 交互 ---------------- */
  const tnmState = { T: 1, N: 0, M: 0 };

  const tnmCopy = {
    I: {
      advice: "以根治为目标：局部治疗为主，手术切除是早期实体瘤最有效的根治方式。",
      info: "信息学能插在哪：把病灶在既有影像里标出来（机会性筛查）、把切缘判断交给术中影像，减少「该切没切到」。",
    },
    II: {
      advice: "仍争取根治，但开始需要权衡：切多大范围、是否先做全身治疗、功能保留到什么程度。",
      info: "信息学能插在哪：把多次影像对齐、量化肿瘤体积与位置变化，让「有没有变」有客观依据。",
    },
    III: {
      advice: "多学科协作：新辅助治疗（化疗/放疗/靶向/免疫）先把肿瘤缩小，再评估手术。",
      info: "信息学能插在哪：新辅助前后对比、疗效评估、靶区勾画——判断「现在能不能切」需要可量化的影像证据。",
    },
    IV: {
      advice: "全身治疗为主，目标从「清除」转向「长期控制」，把它压成可共存的慢性病。",
      info: "信息学能插在哪：疗效与耐药监测、不良反应管理、随访数据的纵向对比。",
    },
  };

  function stageOf({ T, N, M }) {
    if (M === 1) return "IV";
    if (T === 4 || N === 2) return "III";
    if (T === 3 || N === 1) return "II";
    return "I";
  }

  const tnmOut = $("#tnm-out");

  function renderTnm() {
    if (!tnmOut) return;
    const stage = stageOf(tnmState);
    const copy = tnmCopy[stage];
    tnmOut.innerHTML = `
      <div class="tnm-stage">
        <span>T${tnmState.T}</span><span>N${tnmState.N}</span><span>M${tnmState.M}</span>
        <b>${stage} 期</b>
      </div>
      <p class="tnm-advice">${copy.advice}</p>
      <p class="tnm-info"><b>信息学能插在哪：</b>${copy.info.replace(/^.*?：/, "")}</p>
    `;
  }

  $$(".seg").forEach((seg) => {
    seg.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".seg-btn");
      if (!btn) return;
      const group = seg.dataset.group;
      tnmState[group] = Number(btn.dataset.val);
      $$(".seg-btn", seg).forEach((b) => b.classList.toggle("is-active", b === btn));
      renderTnm();
    });
  });
  renderTnm();

  /* ---------------- 六癌同片 ---------------- */
  const organData = {
    stomach: {
      name: "胃",
      model: "GRAPE",
      text: "常规腹部平扫 CT 上识别胃壁细微增厚与纹理异常。30 余万人前瞻性验证：提示高危者接受胃镜后，胃癌检出率 21%，其中超四成为早期。",
      facts: ["不新增检查：用已经拍过的平扫 CT", "提示的是「去做胃镜」，确诊仍靠病理"],
    },
    liver: {
      name: "肝",
      model: "OLIVE",
      text: "同一张平扫 CT 上评估肝脏低密度灶与边缘形态，作为泛癌筛查的一部分，用于提示需要进一步增强影像或随访的区域。",
      facts: ["与胃癌、胰腺癌共用同一次扫描", "肝脏对比度依赖扫描期相，泛化是难点"],
    },
    pancreas: {
      name: "胰腺",
      model: "PANDA",
      text: "胰腺位置深、早期几乎无症状，是最难的早筛之一。平扫 CT + AI 的多中心研究显示：敏感性 92.9%，特异性 99.9%。",
      facts: ["敏感性 92.9% / 特异性 99.9%", "早筛价值在于把「发现时已晚期」提前"],
    },
    colon: {
      name: "肠",
      model: "OLIVE",
      text: "在平扫 CT 上观察肠壁增厚、肠腔形态与周围脂肪间隙，作为结直肠病变的提示信号；确诊仍依赖肠镜。",
      facts: ["与结肠镜互补：先筛人，再筛病灶", "对肠道准备与气体状态敏感"],
    },
    kidney: {
      name: "肾",
      model: "OLIVE",
      text: "肾脏在平扫 CT 上对比度较好，模型可识别形态不规则、密度不均的可疑区域，提示进一步评估。",
      facts: ["平扫即可见，机会性筛查性价比高", "需与良性囊肿、血管平滑肌脂肪瘤区分"],
    },
    bladder: {
      name: "膀胱",
      model: "OLIVE",
      text: "膀胱壁增厚与腔内突起是提示信号，模型在平扫 CT 上标记可疑区域，供影像科医生复核。",
      facts: ["常与血尿症状结合判断", "小病灶易被尿液与肠气干扰"],
    },
  };

  const organPanel = $("#organ-panel");
  const organShapes = $$(".organ-shape");
  const organChips = $$(".chip[data-organ]");

  function setOrgan(key) {
    const d = organData[key];
    if (!d || !organPanel) return;
    organShapes.forEach((s) => s.classList.toggle("is-active", s.dataset.organ === key));
    organChips.forEach((c) => c.classList.toggle("is-active", c.dataset.organ === key));
    organPanel.innerHTML = `
      <span class="organ-kicker">${d.model} · ${d.name}</span>
      <h4>${d.name}：${d.model} 在平扫 CT 上看什么</h4>
      <p>${d.text}</p>
      <ul class="organ-facts">${d.facts.map((f) => `<li>${f}</li>`).join("")}</ul>
    `;
  }

  organShapes.forEach((s) => {
    const key = s.dataset.organ;
    s.setAttribute("tabindex", "0");
    s.setAttribute("role", "button");
    s.setAttribute("aria-label", `查看 ${organData[key]?.name || key} 的筛查信息`);
    s.addEventListener("mouseenter", () => setOrgan(key));
    s.addEventListener("focus", () => setOrgan(key));
    s.addEventListener("click", () => setOrgan(key));
    s.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        setOrgan(key);
      }
    });
  });

  organChips.forEach((c) => {
    c.addEventListener("click", () => {
      setOrgan(c.dataset.organ);
      organPanel?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
    });
  });

  /* ---------------- 临床路径折叠 ---------------- */
  $$(".j-item").forEach((item) => {
    const head = $(".j-head", item);
    head?.addEventListener("click", () => {
      const open = item.classList.toggle("is-open");
      head.setAttribute("aria-expanded", String(open));
      if (open) {
        $$(".j-item").forEach((other) => {
          if (other !== item) {
            other.classList.remove("is-open");
            $(".j-head", other)?.setAttribute("aria-expanded", "false");
          }
        });
      }
    });
  });

  /* ---------------- 证据标注：悬停看来源，点击跳到文献 ---------------- */
  $$(".cite").forEach((sup) => {
    const n = sup.dataset.ref;
    const li = document.getElementById(`ref-${n}`);
    if (li) {
      const text = li.textContent.replace(/\s+/g, " ").trim();
      sup.title = `[${n}] ${text.slice(0, 90)}${text.length > 90 ? "…" : ""}`;
    }
    sup.addEventListener("click", () => {
      if (!li) return;
      li.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      li.classList.add("is-flash");
      setTimeout(() => li.classList.remove("is-flash"), 1600);
    });
  });
})();
