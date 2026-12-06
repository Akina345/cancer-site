/* ==========================================================================
   08 · 一次决定（病例沙盘）
   规则引擎 + 状态机：每个选择累计「天数 / 花费 / 标记」，最后与指南路径对比。
   纯前端、无网络；文案是教学模拟，不做诊断。
   ========================================================================== */
(() => {
  "use strict";

  const stage = document.getElementById("case-stage");
  if (!stage) return;

  const elDays = document.getElementById("cs-days");
  const elCost = document.getElementById("cs-cost");
  const elStep = document.getElementById("cs-step");
  const elFlags = document.getElementById("cs-flags");

  const FLAG_TEXT = {
    delay: "拖延",
    over: "过度检查",
    false_alarm: "虚惊一场",
    overdx: "过度治疗",
    missed: "漏诊",
    ok: "按指南",
  };

  /* 指南路径（对照基线） */
  const GUIDE = { days: 3 + 90 + 14, cost: 50 + 300 + 300 + 48000, label: "首诊 → 低剂量 CT → 3 个月复查 → 手术 → 随访" };

  const NODES = {
    first: {
      step: "① 首诊",
      title: "咳嗽三周，痰里带血丝",
      body:
        "王先生 55 岁，吸烟 30 年，每天一包。咳嗽三周，前天痰里带过一次血丝。他说“不疼，应该没事”，但家里人不放心。",
      q: "第一站，他去哪儿？",
      choices: [
        {
          k: "A",
          label: "先上网搜，观察两周再说",
          days: 14,
          cost: 0,
          flag: "delay",
          note: "两周里没更糟，但也没更好。",
          next: "imaging",
        },
        {
          k: "B",
          label: "去药店买止咳药，先吃一周",
          days: 7,
          cost: 60,
          flag: "delay",
          note: "咳嗽轻了一点，血丝没有了——这让他更放心了。",
          next: "imaging",
        },
        {
          k: "C",
          label: "挂呼吸内科",
          days: 1,
          cost: 50,
          next: "imaging",
        },
      ],
    },

    imaging: {
      step: "② 影像",
      title: "医生听诊有湿啰音，开了检查",
      body: "门诊医生说：光凭听诊看不出结节，得看片子。",
      q: "选哪个检查？",
      choices: [
        {
          k: "A",
          label: "拍个胸片（X 光）",
          days: 1,
          cost: 120,
          note: "便宜、快，但 1 cm 以下的结节很容易被心影、肋骨挡住。",
          next: "xray",
        },
        {
          k: "B",
          label: "低剂量 CT（LDCT）",
          days: 1,
          cost: 300,
          note: "剂量约为常规 CT 的 1/5，是目前唯一被证明能降低肺癌死亡率的筛查手段。",
          next: "nodule",
        },
        {
          k: "C",
          label: "直接上 PET-CT",
          days: 3,
          cost: 7800,
          flag: "over",
          note: "它擅长判断“已经确定的病灶有没有远处转移”，不适合当第一步筛查。",
          next: "nodule",
        },
      ],
    },

    xray: {
      step: "③ 胸片结果",
      title: "报告写着「双肺纹理增粗，未见明确结节」",
      body: "医生看完说：先按炎症治，两周不好再来。王先生觉得心里石头落地了。",
      q: "这时候，怎么办？",
      choices: [
        {
          k: "A",
          label: "坚持要求做一次 CT",
          days: 2,
          cost: 300,
          note: "医生说“你要真不放心就做一个”，CT 上看到了那个 8 mm 的结节。",
          next: "nodule",
        },
        {
          k: "B",
          label: "拿药回家，半年后再说",
          days: 180,
          flag: "missed",
          note: "半年里，结节长大了。",
          next: "late",
        },
      ],
    },

    nodule: {
      step: "④ 第一次 CT",
      title: "右上肺 8 mm 磨玻璃结节，边界清",
      body:
        "影像科建议：8 mm 的纯磨玻璃结节，恶性概率不高，但需要随访观察。医生说“现在做手术，可能白挨一刀”。",
      fig: { src: "assets/ct-ggo-8mm.svg", cap: "示意图：8 mm 纯磨玻璃结节，边界清，未见实性成分。" },
      q: "你替他选？",
      choices: [
        {
          k: "A",
          label: "立刻手术，切了放心",
          days: 7,
          cost: 45000,
          flag: "overdx",
          note: "切下来病理是「不典型腺瘤样增生」——癌前病变，本来随访就够。",
          next: "overdx",
        },
        {
          k: "B",
          label: "按建议，3 个月后复查",
          days: 90,
          cost: 300,
          next: "growth",
        },
        {
          k: "C",
          label: "不痛不痒，先不管它",
          days: 365,
          flag: "missed",
          next: "late",
        },
      ],
    },

    growth: {
      step: "⑤ 复查",
      title: "11 mm，出现实性成分，边缘分叶",
      body:
        "这次报告的语气变了：病灶增大，实性成分增加，边缘见分叶——这些都是需要进一步处理的信号。",
      fig: { src: "assets/ct-solid-11mm.svg", cap: "示意图：11 mm，出现实性成分，边缘见分叶与毛刺。" },
      q: "下一步？",
      choices: [
        {
          k: "A",
          label: "挂胸外科，进多学科门诊",
          days: 7,
          cost: 500,
          next: "surgery",
        },
        {
          k: "B",
          label: "再等半年看看",
          days: 180,
          flag: "delay",
          next: "late",
        },
      ],
    },

    surgery: {
      step: "⑥ 治疗",
      title: "胸腔镜右上肺叶切除 + 淋巴结采样",
      body:
        "术后病理：浸润性腺癌，IA2 期，淋巴结阴性。医生说：这个分期，五年生存率通常在 80% 以上。",
      q: "接下来该怎么走？",
      choices: [
        {
          k: "A",
          label: "按计划随访：前两年 3–6 个月一次",
          days: 14,
          cost: 48000,
          flag: "ok",
          note: "IA2 期通常不需要辅助化疗，随访是关键。",
          next: "end_good",
        },
      ],
    },

    overdx: {
      step: "⑦ 结局",
      title: "刀口愈合了，但那一刀本可以不做",
      body:
        "病理是癌前病变：不随访可能十年都不变，切掉也不会更长寿。这就是「过度诊断」——查出来的东西，治了也不改变结局，却带来了手术风险与费用。",
      q: "",
      end: {
        verdict: "过度治疗",
        detail: "8 mm 纯磨玻璃结节按指南应随访，直接手术属于过度治疗。",
        tips: [
          "「查出来就是赚到」是错的：一部分结节永远不会威胁生命。",
          "磨玻璃结节的关键不是“有没有”，而是“变不变、实性成分涨不涨”。",
          "手术有代价：肺功能损失、并发症、几万块。",
        ],
      },
    },

    late: {
      step: "⑦ 结局",
      title: "半年后：咳嗽加重、消瘦，CT 见 3 cm 肿块",
      body:
        "纵隔淋巴结肿大，需要穿刺明确分期。如果当初那次 CT 做了、或者复查没拖，这个病灶很可能还停在 IA 期。",
      q: "",
      end: {
        verdict: "延误",
        detail: "从可根治的早期拖到需要综合治疗的中晚期，时间是最贵的成本。",
        tips: [
          "咳嗽三周 + 血丝，值得一次低剂量 CT，而不是两周止咳药。",
          "胸片对 1 cm 以下结节不敏感，不能替代 CT。",
          "「没有更糟」不等于「没有问题」。",
        ],
      },
    },

    end_good: {
      step: "⑦ 结局",
      title: "按指南走完：IA2 期，随访中",
      body:
        "手术切除 + 规范随访。这个结局里，真正起作用的不是某一台设备，而是「没有拖」和「没有多切」。",
      q: "",
      end: {
        verdict: "接近指南路径",
        detail: "首诊及时、用对了检查、随访没断——每一步都不惊艳，但合起来就是最好的结果。",
        tips: [
          "低剂量 CT 是筛查，不是体检套餐里的“顺手加一项”。",
          "随访不是“没事找事”，它决定了结节是观察还是干预。",
          "把每次报告存好、按时间排开，比记住“上次好像是 6 mm”有用得多。",
        ],
      },
    },
  };

  let state = null;

  function reset() {
    state = { node: "first", days: 0, cost: 0, flags: new Set(), trail: [] };
    render();
  }

  function paint() {
    elDays.textContent = state.days;
    elCost.textContent = state.cost.toLocaleString("zh-CN");
    const node = NODES[state.node];
    elStep.textContent = node ? node.step : "—";
    elFlags.innerHTML = state.flags.size
      ? Array.from(state.flags)
          .map((f) => `<span class="cl-flag f-${f}">${FLAG_TEXT[f] || f}</span>`)
          .join("")
      : '<span class="cl-flag f-none">还没有踩坑</span>';
  }

  function render() {
    paint();
    const node = NODES[state.node];
    if (!node) return;

    if (node.end) {
      renderEnd(node);
      return;
    }

    const choices = node.choices
      .map(
        (c, i) => `
        <button class="cs-choice" data-k="${c.k}" data-i="${i}" type="button">
          <span class="cs-key">${c.k}</span>
          <span class="cs-label">${c.label}</span>
          ${c.cost || c.days
            ? `<span class="cs-cost">${c.cost ? "¥" + c.cost.toLocaleString("zh-CN") : ""}${c.cost && c.days ? " · " : ""}${c.days ? c.days + " 天" : ""}</span>`
            : ""}
        </button>`
      )
      .join("");

    stage.innerHTML = `
      <div class="cs-card">
        <div class="cs-kicker">${node.step}</div>
        <h3 class="cs-title">${node.title}</h3>
        <p class="cs-body">${node.body}</p>
        ${
          node.fig
            ? `<figure class="cs-fig"><img src="${node.fig.src}" alt="${node.fig.cap}" loading="lazy" /><figcaption>${node.fig.cap}<span>示意图形，非真实影像、不按解剖比例</span></figcaption></figure>`
            : ""
        }
        <p class="cs-q">${node.q}</p>
        <div class="cs-choices">${choices}</div>
        <p class="cs-note" id="cs-note" hidden></p>
      </div>`;

    stage.querySelectorAll(".cs-choice").forEach((btn) => {
      btn.addEventListener("click", () => choose(Number(btn.dataset.i)));
    });
  }

  function choose(i) {
    const node = NODES[state.node];
    const c = node.choices[i];
    if (!c) return;

    state.days += c.days || 0;
    state.cost += c.cost || 0;
    if (c.flag) state.flags.add(c.flag);
    state.trail.push({ step: node.step, label: c.label, days: c.days || 0, cost: c.cost || 0 });
    state.node = c.next;
    paint();

    if (c.note) {
      const note = stage.querySelector("#cs-note");
      const card = stage.querySelector(".cs-card");
      if (note && card) {
        card.classList.add("is-dim");
        note.hidden = false;
        note.innerHTML = `<span class="cs-flash">${c.note}</span>`;
        setTimeout(() => card.classList.remove("is-dim"), 900);
      }
    }
    setTimeout(render, c.note ? 1100 : 260);
  }

  function renderEnd(node) {
    const e = node.end;
    const dDays = state.days - GUIDE.days;
    const dCost = state.cost - GUIDE.cost;
    const sign = (n, unit) => (n > 0 ? `多 ${n}${unit}` : n < 0 ? `少 ${Math.abs(n)}${unit}` : "持平");

    stage.innerHTML = `
      <div class="cs-end">
        <div class="cs-kicker">${node.step}</div>
        <h3 class="cs-title">${node.title}</h3>
        <p class="cs-body">${node.body}</p>

        <div class="cs-verdict v-${state.flags.has("ok") ? "ok" : "bad"}">
          <b>${e.verdict}</b><span>${e.detail}</span>
        </div>

        <div class="cs-compare">
          <div class="cs-cmp">
            <span>你的路径</span>
            <b>${state.days} 天</b><i>¥${state.cost.toLocaleString("zh-CN")}</i>
          </div>
          <div class="cs-cmp ref">
            <span>指南路径</span>
            <b>${GUIDE.days} 天</b><i>¥${GUIDE.cost.toLocaleString("zh-CN")}</i>
          </div>
          <div class="cs-cmp diff">
            <span>差值</span>
            <b>${sign(dDays, " 天")}</b><i>${sign(dCost, " 元")}</i>
          </div>
        </div>

        <ul class="cs-tips">${e.tips.map((t) => `<li>${t}</li>`).join("")}</ul>

        <div class="cs-actions">
          <button class="btn-primary" id="cs-again" type="button">再走一遍</button>
          <a class="btn-ghost" href="#tools">去看看工具</a>
        </div>
        <p class="disclaimer">教学模拟：路径与数字经过简化，用来说明“时间与选择”的代价，不构成任何诊疗建议。</p>
      </div>`;

    const again = document.getElementById("cs-again");
    if (again) again.addEventListener("click", reset);
  }

  /* 键盘：数字选，R 重来 */
  document.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("deck")) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;

    if (e.key === "r" || e.key === "R") {
      reset();
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 9) {
      const btns = stage.querySelectorAll(".cs-choice");
      const btn = btns[n - 1];
      if (btn) btn.click();
    }
  });

  reset();
})();
