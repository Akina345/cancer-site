/* 医学信息学 × 癌症 —— 诊室外的小工具
   筛查建议器（B 输入 / A 下一步 / D 不必做 / E 三年安排 / C 就诊清单）
   复查日历 / 术语速查 / 手机页签 / PWA 注册
   纯原生，无依赖。所有建议都是科普分层，不做诊断。 */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k, d) {
      try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    },
  };

  /* ============================== 检查项目字典（A：下一步） ============================== */
  const EXAM = {
    colorectal: {
      dept: "消化内科 / 胃肠外科",
      exam: "结肠镜（或每年一次 FIT 粪便检测）",
      dura: "半天；肠镜需提前 1 天清肠",
      prep: "低渣饮食 + 清肠药；服抗凝药需提前告诉医生；建议家属陪同",
    },
    lung: {
      dept: "呼吸与危重症医学科 / 胸外科",
      exam: "低剂量螺旋 CT（LDCT）",
      dura: "10 分钟，当天出结果",
      prep: "无需空腹；穿无金属衣物",
    },
    breast: {
      dept: "乳腺外科 / 甲乳外科",
      exam: "钼靶 X 线（致密型乳腺加做超声）",
      dura: "20 分钟",
      prep: "避开月经前一周；当天不要用爽身粉、止汗剂",
    },
    cervix: {
      dept: "妇科",
      exam: "HPV 检测，或细胞学（TCT）",
      dura: "10 分钟",
      prep: "避开经期；检查前 24 小时避免性生活与阴道用药",
    },
    stomach: {
      dept: "消化内科",
      exam: "胃镜（可选无痛）",
      dura: "半天；需空腹 8 小时",
      prep: "停抗凝药需问医生；无痛胃镜需家属陪同",
    },
    liver: {
      dept: "肝病科 / 感染科",
      exam: "腹部超声 + 甲胎蛋白（AFP）",
      dura: "半天",
      prep: "空腹 8 小时",
    },
  };

  /* ============================== 表单读取（B） ============================== */
  const el = {
    age: $("#tr-age"),
    sex: $("#tr-sex"),
    smoke: $("#tr-smoke"),
    fam: $("#tr-fam"),
    drink: $("#tr-drink"),
    weight: $("#tr-weight"),
    expo: $("#tr-expo"),
    last: $("#tr-last"),
    hp: $("#tr-hp"),
    hbv: $("#tr-hbv"),
    polyp: $("#tr-polyp"),
    symp: $("#tr-symp"),
    out: $("#tr-out"),
    notnow: $("#tr-notnow"),
    plan: $("#tr-plan"),
    build: $("#tr-build"),
  };

  function input() {
    return {
      age: Number(el.age && el.age.value),
      sex: el.sex ? el.sex.value : "female",
      smoke: el.smoke && el.smoke.value === "1",
      fam: el.fam ? el.fam.value : "no", // yes | no | unknown
      drink: el.drink && el.drink.value === "1",
      weight: el.weight && el.weight.value === "1",
      expo: el.expo && el.expo.value === "1",
      last: el.last ? el.last.value : "none", // none | normal | abnormal
      hp: !!(el.hp && el.hp.checked),
      hbv: !!(el.hbv && el.hbv.checked),
      polyp: !!(el.polyp && el.polyp.checked),
      symp: !!(el.symp && el.symp.checked),
    };
  }

  /* ============================== 规则：建议 + 不必做 + 问题 ============================== */
  function assess(v) {
    const recs = [];
    const notNow = [];
    const q = [];
    const famYes = v.fam === "yes";

    if (v.last === "abnormal") {
      recs.push({
        key: "recheck",
        title: "先把上次的异常项复查掉",
        tag: "优先",
        what: "体检报告上写着「建议复查」的项目，先按报告上写的科室与时间复查，不要直接跳去做新的筛查项目。",
        why: "筛查是给没症状的人排雷；已知异常属于诊断流程，两者的路径不一样。",
        dept: "按报告提示的科室",
        exam: "按报告建议的项目",
        dura: "依项目而定",
        prep: "带上上次的报告原件与影像片子",
      });
    }

    if (v.symp || v.weight) {
      recs.push({
        key: "symptom",
        title: v.weight ? "不明原因体重下降，先就诊" : "有症状，先看门诊而不是体检",
        tag: "优先",
        what:
          (v.symp ? "近三个月出现便血、持续咳嗽、吞咽不适、异常出血等；" : "") +
          (v.weight ? "半年内体重不明原因下降 5% 以上；" : "") +
          "先挂相应专科做诊断性检查，别按体检套餐走。",
        why: "有症状时检查逻辑是「查明原因」，与人群筛查不能互相替代。",
        dept: "按症状选科：消化道→消化内科，呼吸道→呼吸科，异常出血→妇科/泌尿外科",
        exam: "由接诊医生决定",
        dura: "当天可完成初诊",
        prep: "记下症状开始时间、频率、诱因，写在一张纸上带给医生",
      });
    }

    if (v.age >= 45 || (famYes && v.age >= 40) || v.polyp) {
      const early = famYes || v.polyp;
      recs.push({
        key: "colorectal",
        title: "结直肠癌",
        tag: early ? "建议提前" : "常规筛查",
        what: early
          ? window.__famStart
            ? window.__famStart + " 岁起（按你填的家系图估算，比最早发病早约 10 年、且不晚于 40 岁）；肠镜每 3–5 年（有息肉按医生定的间隔）。"
            : "40 岁起、或比最年轻患者发病年龄提前 10 年开始；肠镜每 3–5 年（有息肉按医生定的间隔）。"
          : "45–75 岁：肠镜每 10 年一次，或每年一次 FIT；FIT 阳性再做肠镜。",
        why: early
          ? "依据：直系亲属史或息肉史属高危，起始年龄与间隔都要前移。"
          : "依据：45 岁起筛查已成国内共识，切掉息肉即可阻断。",
        ...EXAM.colorectal,
        cycle: early ? 3 : 10,
      });
    } else {
      notNow.push([
        `结肠镜（你 ${Number.isFinite(v.age) ? v.age + " 岁" : "这个年龄"}、无家族史、无息肉史）`,
        "现在还不到常规起始年龄；提前做收益很小，却要承担清肠、请假和肠镜本身的风险。45 岁再开始。",
      ]);
    }

    if (v.smoke && v.age >= 50) {
      recs.push({
        key: "lung",
        title: "肺癌",
        tag: "每年一次",
        what: "低剂量螺旋 CT（LDCT）每年一次。",
        why: "依据：50–80 岁、吸烟≥20 包年、现吸或戒烟不足 15 年，属肺癌筛查高危。",
        ...EXAM.lung,
        cycle: 1,
      });
    } else {
      notNow.push([
        "低剂量螺旋 CT",
        v.sex === "male" || v.smoke
          ? "你还不满足年龄与吸烟史的组合条件；每年做一次胸 CT 的辐射累积与假阳性代价，高于当前收益。"
          : "不吸烟人群不作为常规肺癌筛查手段；有持续咳嗽、咯血再按症状就诊。",
      ]);
    }

    if (v.sex === "female" && v.age >= 40) {
      recs.push({
        key: "breast",
        title: "乳腺癌",
        tag: famYes ? "建议提前" : "影像筛查",
        what: famYes
          ? "40 岁前与医生讨论起始时间，通常加做乳腺超声；钼靶每 1–2 年。"
          : "40–74 岁：钼靶每 1–2 年一次；致密型乳腺加做超声。",
        why: "依据：亚洲女性乳腺偏致密，钼靶联合超声可提高检出。",
        ...EXAM.breast,
        cycle: 2,
      });
    } else {
      notNow.push([
        "乳腺钼靶",
        v.sex === "male" ? "男性乳腺癌发病率极低，不作为人群筛查项目。" : "40 岁前乳腺组织致密，钼靶敏感度低，通常以超声和触诊为主。",
      ]);
    }

    if (v.sex === "female" && v.age >= 21 && v.age <= 65) {
      recs.push({
        key: "cervix",
        title: "宫颈癌",
        tag: "按年龄选一项",
        what: "21–29 岁：细胞学每 3 年；30–65 岁：HPV 每 5 年，或 HPV + 细胞学联合每 5 年。",
        why: "依据：HPV 是必要条件，疫苗 + 筛查双保险。",
        ...EXAM.cervix,
        cycle: 5,
      });
    } else if (v.sex === "female" && v.age > 65) {
      notNow.push(["宫颈癌筛查", "65 岁以上且既往筛查充分的人可以停止；若既往从未规范筛查，需补查一次再决定。"]);
    }

    if (v.age >= 40 && (v.hp || famYes)) {
      recs.push({
        key: "stomach",
        title: "胃癌",
        tag: "高危人群",
        what: "胃镜每 2–3 年一次；幽门螺杆菌阳性先规范根除，再按医生建议复查。",
        why: "依据：40 岁以上合并幽门螺杆菌感染、慢性萎缩性胃炎或家族史者建议胃镜。",
        ...EXAM.stomach,
        cycle: 2,
      });
    }

    if (v.hbv) {
      recs.push({
        key: "liver",
        title: "肝癌",
        tag: "每 6 个月",
        what: "腹部超声 + 甲胎蛋白（AFP）每 6 个月一次。",
        why: "依据：乙肝/丙肝、肝硬化是肝癌主要高危因素，半年一查可发现早期小肝癌。",
        ...EXAM.liver,
        cycle: 0.5,
      });
    } else {
      notNow.push(["每半年肝癌筛查", "没有乙肝、丙肝或肝硬化，不需要把超声 + AFP 当常规项目做。"]);
    }

    notNow.push([
      "全身 PET-CT / 每年全身 CT",
      "没有确诊或高度怀疑时，这类检查的辐射剂量和假阳性代价远大于收益，容易查出一堆需要活检却没意义的东西。",
    ]);
    notNow.push([
      "肿瘤标志物套餐（CEA / CA125 / CA199…）",
      "不推荐用于无症状人群普筛：指标升高不等于癌，正常也不排癌，最常见的结果是虚惊一场加一串复查。",
    ]);

    // 就诊时可以问的问题
    if (v.fam === "unknown") {
      q.push("我不确定家里有没有肿瘤病史——这会影响我该从几岁开始筛查吗？怎么问清楚？");
    } else if (famYes) {
      q.push("我直系亲属患过肿瘤，我该比常规提前几年开始、间隔多久？");
    } else {
      q.push("以我目前的情况，哪些检查是真正必要的、哪些可以不做？");
    }
    if (v.smoke) q.push("我大约多少包年，算不算肺癌筛查的高危人群？");
    if (v.hp) q.push("幽门螺杆菌根除后，多久复查一次？家里其他人要不要一起查？");
    if (v.symp) q.push("这些症状需要优先做哪项检查？挂哪个科最快？");
    q.push("有没有更便宜但效果接近的替代方案（比如用 FIT 代替肠镜）？");
    q.push("这些检查各自的辐射 / 风险，和漏诊的风险相比，该怎么权衡？");
    q.push("这些检查大概要花多少钱、医保能不能报、需要请几天假？");
    q.push("如果这次结果正常，下一次应该什么时候来？");
    q.push("除了检查，我在生活习惯上做什么，能实际降低风险？");

    return { recs, notNow, questions: q.slice(0, 5) };
  }

  /* ============================== 渲染 ============================== */
  function cardHTML(r) {
    return `<article class="tr-card">
      <h4>${r.title} <em>${r.tag}</em></h4>
      <p>${r.what}</p>
      <div class="tr-meta">
        <span><b>科室</b> ${r.dept}</span>
        <span><b>项目</b> ${r.exam}</span>
        <span><b>用时</b> ${r.dura}</span>
      </div>
      <p class="tr-why">准备：${r.prep}<br />${r.why}</p>
    </article>`;
  }

  function renderNotNow(list) {
    if (!el.notnow) return;
    if (!list.length) {
      el.notnow.innerHTML = "";
      return;
    }
    el.notnow.innerHTML = `<h4>现在不必做（以及为什么）</h4>
      <ul>${list.map(([t, why]) => `<li><span><b>${t}</b>：${why}</span></li>`).join("")}</ul>`;
  }

  function renderPlan(recs) {
    if (!el.plan) return;
    const years = ["今年", "明年", "后年"];
    const cols = years.map(() => []);
    recs.forEach((r) => {
      if (!r.cycle) return;
      if (r.cycle <= 1) {
        years.forEach((_, i) => cols[i].push(`<b>${r.title}</b> · ${shortExam(r)}`));
      } else {
        if (r.cycle <= 2) {
          cols[0].push(`<b>${r.title}</b> · ${shortExam(r)}`);
          cols[2].push(`<b>${r.title}</b> · ${shortExam(r)}`);
        } else {
          cols[0].push(`<b>${r.title}</b> · ${shortExam(r)}`);
        }
      }
    });
    el.plan.innerHTML = `<h4>三年安排</h4>
      <p class="plan-sub">按你现在的年龄与条件排：该做的放进来，不做的空着——空着也是一种结论。</p>
      <div class="plan-cols">
        ${years
          .map(
            (y, i) => `<div class="plan-col"><h5>${y}${i === 0 ? " · 现在" : ""}</h5>
          ${cols[i].length ? `<ul>${cols[i].map((x) => `<li>${x}</li>`).join("")}</ul>` : `<p class="plan-empty">这一年没有必须做的筛查</p>`}
        </div>`
          )
          .join("")}
      </div>`;
  }

  function shortExam(r) {
    const m = {
      colorectal: "肠镜",
      lung: "低剂量 CT",
      breast: "钼靶",
      cervix: "HPV / TCT",
      stomach: "胃镜",
      liver: "超声 + AFP",
      recheck: "按报告复查",
      symptom: "专科就诊",
    };
    return m[r.key] || r.exam;
  }

  let CURRENT = null;

  function render() {
    if (!el.out) return;
    const v = input();
    if (!Number.isFinite(v.age) || v.age < 18) {
      el.out.innerHTML = `<p class="tr-none">先填一个年龄（18–90）。不同年龄段的建议差别很大，不填没法给。</p>`;
      renderNotNow([]);
      if (el.plan) el.plan.innerHTML = "";
      CURRENT = null;
      return;
    }
    const res = assess(v);
    CURRENT = { v, res };
    el.out.innerHTML =
      `<div class="tr-count">${res.recs.length} 条建议 · 按优先级排列</div>` + res.recs.map(cardHTML).join("");
    renderNotNow(res.notNow);
    renderPlan(res.recs);
  }

  /* ============================== C：就诊清单 ============================== */
  const cl = $("#checklist");
  const clInner = $("#cl-inner");

  function buildChecklist() {
    if (!CURRENT || !clInner) return false;
    const { v, res } = CURRENT;
    const flags = [
      v.hp && "幽门螺杆菌阳性 / 慢性胃炎",
      v.hbv && "乙肝 / 丙肝 / 肝硬化",
      v.polyp && "肠息肉病史",
      v.symp && "近三月有异常症状",
      v.drink && "经常饮酒",
      v.weight && "半年内体重下降 5% 以上",
      v.expo && "职业粉尘 / 石棉 / 油烟暴露",
    ].filter(Boolean);

    const lastMap = { none: "没做过 / 记不清", normal: "做过，无明显异常", abnormal: "做过，有异常项待复查" };
    const famMap = { yes: "有（肠、肺、乳腺、胃、肝之一）", no: "无", unknown: "不确定" };

    const now = new Date();
    const dateStr = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`;

    clInner.innerHTML = `
      <h2>就诊清单</h2>
      <p class="cl-sub">拿去门诊时给医生看，或自己照着问。生成于 ${dateStr}。</p>

      <div class="cl-sec">
        <h3>基本信息</h3>
        <div class="cl-grid">
          <div><b>年龄</b> ${v.age}</div>
          <div><b>性别</b> ${v.sex === "female" ? "女" : "男"}</div>
          <div><b>吸烟</b> ${v.smoke ? "吸 / 戒烟不足 15 年" : "不吸"}</div>
          <div><b>家族史</b> ${famMap[v.fam]}</div>
          <div><b>饮酒</b> ${v.drink ? "经常" : "不喝 / 偶尔"}</div>
          <div><b>体重变化</b> ${v.weight ? "下降 5% 以上" : "基本没变"}</div>
          <div><b>职业暴露</b> ${v.expo ? "有" : "无"}</div>
          <div><b>上次体检</b> ${lastMap[v.last]}</div>
          <div><b>既往</b> ${flags.length ? flags.join("；") : "无特殊"}</div>
        </div>
      </div>

      <div class="cl-sec">
        <h3>可以谈的筛查（按优先级）</h3>
        ${
          res.recs.length
            ? res.recs.slice(0, 5).map((r) => `<p class="cl-rec"><b>${r.title}</b>：${r.what}<br />科室：${r.dept} ｜ 项目：${r.exam} ｜ ${r.dura}</p>`).join("")
            : `<p class="cl-rec">按目前填写的信息，没有明确的额外筛查指征。</p>`
        }
      </div>

      <div class="cl-sec">
        <h3>我想问医生的 5 个问题</h3>
        ${res.questions.map((x) => `<p class="cl-q">${x}</p>`).join("")}
      </div>

      <div class="cl-sec">
        <h3>我不打算做 / 需要问清楚的</h3>
        ${res.notNow.slice(0, 3).map(([t]) => `<p class="cl-rec">· ${t}——需要确认是否真的不必要。</p>`).join("")}
      </div>

      <p class="cl-foot">
        这份清单是依据公开筛查共识做的科普整理，<b>不是诊断、不是医嘱</b>，也不替代门诊。
        检查是否要做、什么时候做，请以接诊医生的判断为准；如有症状变化请及时就医。
        清单只在本机生成，不会上传。
      </p>
    `;
    return true;
  }

  function openChecklist() {
    if (!buildChecklist()) return;
    if (CURRENT) {
      window.__lastChecklist = {
        title: "就诊清单",
        stage: CURRENT.res.recs.length ? CURRENT.res.recs[0].title : "",
        treat: "",
        ts: Date.now(),
      };
    }
    cl.hidden = false;
    document.body.classList.add("has-cl");
    document.body.style.overflow = "hidden";
  }
  function closeChecklist() {
    if (!cl) return;
    cl.hidden = true;
    document.body.classList.remove("has-cl");
    document.body.style.overflow = "";
  }

  // 档案模块「重开」时用：直接显示已有内容，不重新生成
  window.__openChecklist = () => {
    cl.hidden = false;
    document.body.classList.add("has-cl");
    document.body.style.overflow = "hidden";
  };

  if (el.out) {
    [el.sex, el.smoke, el.fam, el.drink, el.weight, el.expo, el.last].forEach((x) => x && x.addEventListener("change", render));
    if (el.age) {
      el.age.addEventListener("input", render);
      el.age.addEventListener("change", render);
    }
    [el.hp, el.hbv, el.polyp, el.symp].forEach((x) => x && x.addEventListener("change", render));
    if (el.build) el.build.addEventListener("click", openChecklist);
    render();
  }

  const clPrint = $("#cl-print");
  const clClose = $("#cl-close");
  if (clPrint) clPrint.addEventListener("click", () => window.print());
  if (clClose) clClose.addEventListener("click", closeChecklist);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cl && !cl.hidden) closeChecklist();
  });

  /* ============================== 复查日历 ============================== */
  const fuStage = $("#fu-stage");
  const fuTreat = $("#fu-treat");
  const fuCount = $("#fu-count");
  const fuList = $("#fu-list");
  const fuMeter = $("#fu-meter");
  const fuMeterText = $("#fu-meter-text");
  const fuReset = $("#fu-reset");

  function milestones(stage, treat) {
    const base = [
      { at: "3 个月", badge: "第 1 次", items: "病史与体检、肿瘤标志物、按瘤种复查影像（CT / 超声 / 内镜）" },
      { at: "6 个月", badge: "第 2 次", items: "相同项目；对照上次结果看趋势" },
      { at: "12 个月", badge: "第 3 次", items: "加一次全身评估（按医生判断是否做 CT）" },
      { at: "18 个月", badge: "第 4 次", items: "影像 + 标志物" },
      { at: "24 个月", badge: "第 5 次", items: "两年节点：影像复查 + 生活质量评估" },
      { at: "36 个月", badge: "第 6 次", items: "间隔放宽到 6–12 个月" },
      { at: "48 个月", badge: "第 7 次", items: "同上" },
      { at: "60 个月", badge: "第 8 次", items: "五年节点；之后每年一次" },
    ];
    if (treat === "radio") {
      base.unshift({ at: "放疗后 1–3 个月", badge: "首次评估", items: "影像评估疗效（放疗后退缩需要时间，别急着判成败）" });
    }
    if (treat === "systemic" || stage === "IV") {
      base.unshift({ at: "每 2–3 个月", badge: "治疗中评估", items: "按治疗线做影像评估；出现新症状提前回诊" });
    }
    return base;
  }

  const fuKey = () => `fu-done::${fuStage.value}::${fuTreat.value}`;

  function renderFollowup() {
    if (!fuList) return;
    const list = milestones(fuStage.value, fuTreat.value);
    const done = new Set(store.get(fuKey(), []));
    fuList.innerHTML = list
      .map(
        (m, i) => `<li class="fu-item${done.has(i) ? " is-done" : ""}">
        <input class="fu-check" type="checkbox" data-i="${i}" ${done.has(i) ? "checked" : ""} aria-label="标记已完成：${m.at}" />
        <div>
          <div class="fu-what">${m.items}</div>
          <div class="fu-when">${m.at} · ${m.badge}</div>
        </div>
        <span class="fu-badge">${String(i + 1).padStart(2, "0")}</span>
      </li>`
      )
      .join("");

    const total = list.length;
    const n = done.size;
    if (fuMeter) fuMeter.style.width = total ? `${(n / total) * 100}%` : "0";
    if (fuMeterText) fuMeterText.textContent = `${n} / ${total}`;
    if (fuCount) fuCount.value = String(n);

    $$(".fu-check", fuList).forEach((cb) => {
      cb.addEventListener("change", () => {
        const i = Number(cb.dataset.i);
        const cur = new Set(store.get(fuKey(), []));
        cb.checked ? cur.add(i) : cur.delete(i);
        store.set(fuKey(), Array.from(cur));
        renderFollowup();
      });
    });
  }

  if (fuList) {
    [fuStage, fuTreat].forEach((x) => x && x.addEventListener("change", renderFollowup));
    fuCount &&
      fuCount.addEventListener("change", () => {
        const list = milestones(fuStage.value, fuTreat.value);
        const n = Math.min(Number(fuCount.value), list.length);
        store.set(fuKey(), Array.from({ length: n }, (_, i) => i));
        renderFollowup();
      });
    fuReset &&
      fuReset.addEventListener("click", () => {
        store.set(fuKey(), []);
        renderFollowup();
      });
    renderFollowup();
  }

  /* ============================== 术语速查 ============================== */
  const TERMS = {
    tnm: {
      t: "TNM 分期",
      en: "Tumor · Node · Metastasis",
      d: "T 看原发肿瘤多大、侵犯到哪一层；N 看区域淋巴结有没有转移、几个；M 看有没有远处转移。三者组合成 I–IV 期，决定「先手术还是先全身治疗」。",
    },
    dice: {
      t: "Dice 系数",
      en: "Dice similarity coefficient",
      d: "两个区域重叠程度的分数，等于 2×交集 ÷（A 面积 + B 面积）。1 是完全重合。医学图像里常用来衡量「模型标出的范围」和「医生勾画的范围」差多少。",
    },
    sens: {
      t: "敏感性 / 特异性",
      en: "Sensitivity / Specificity",
      d: "敏感性＝真有病的人里被查出来的比例（漏诊越少越高）；特异性＝真没病的人里被判为正常的比例（误诊越少越高）。两者通常此消彼长，所以要一起看。",
    },
    opp: {
      t: "机会性筛查",
      en: "Opportunistic screening",
      d: "不是专门为筛查去拍片，而是「你因为别的病拍了一张 CT，顺手用 AI 再看一遍」。成本几乎为零，代价是发现的东西未必都需要处理。",
    },
    neo: {
      t: "新辅助治疗",
      en: "Neoadjuvant therapy",
      d: "手术之前先做化疗/放疗/免疫，目的把肿瘤缩小、把不能切的变成能切，或先试出哪种药有效。做完再评估能不能手术。",
    },
    allinone: {
      t: "All-in-One",
      en: "One-stop planning",
      d: "把「定位 CT → 勾画靶区 → 优化剂量 → 验证」压进一个流程，中间不用人来回导数据、换软件。文中的 24.7 分钟指的就是这一整套。",
    },
  };

  const pop = $("#term-pop");

  function closePop() {
    if (pop) {
      pop.hidden = true;
      pop.dataset.open = "";
    }
  }

  function openPop(key, anchor) {
    const item = TERMS[key];
    if (!item || !pop) return;
    pop.innerHTML = `<b>${item.t}</b><div class="term-en">${item.en}</div><div>${item.d}</div>`;
    pop.hidden = false;
    pop.dataset.open = key;

    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - pw - 12));
    let top = r.bottom + 10;
    if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 10);
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${top + window.scrollY}px`;
  }

  $$(".term-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      e.stopPropagation();
      const key = chip.dataset.term;
      if (pop && pop.dataset.open === key) closePop();
      else openPop(key, chip);
    });
  });
  document.addEventListener("click", (e) => {
    if (pop && !pop.hidden && !pop.contains(e.target)) closePop();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePop();
  });

  /* ============================== 手机页签高亮 ============================== */
  const tabbar = $("#tabbar");
  if (tabbar) {
    const map = [
      ["top", "top"],
      ["triage", "triage"],
      ["followup", "followup"],
      ["journey", "journey"],
    ];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const id = en.target.id;
          const hit = map.find(([, t]) => t === id);
          if (!hit) return;
          $$("a", tabbar).forEach((a) => a.classList.toggle("is-active", a.dataset.tab === hit[0]));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    map.forEach(([, id]) => {
      const node = document.getElementById(id);
      if (node) io.observe(node);
    });
  }

  /* ============================== PWA ============================== */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
