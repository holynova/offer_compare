const colorSet = ["#14746f", "#c84c5d", "#3465d9", "#b98012", "#6f5cc2"];

const demoOffers = [
  {
    name: "A厂 平台岗",
    city: "上海",
    monthly: 42000,
    salaryMonths: 15,
    bonusWorst: 1,
    bonusAvg: 3,
    bonusBest: 5,
    performance: 1,
    equityAnnual: 130000,
    equityVest: 25,
    optionValue: 60000,
    optionChance: 45,
    start: "09:30",
    end: "20:00",
    weekendMode: "none",
    commute: 45,
    tech: 82,
    leadership: 70,
    growth: 8,
    housingRate: 7,
    suppFund: 3000,
  },
  {
    name: "B厂 业务核心",
    city: "杭州",
    monthly: 50000,
    salaryMonths: 14,
    bonusWorst: 0,
    bonusAvg: 2,
    bonusBest: 6,
    performance: 0.95,
    equityAnnual: 220000,
    equityVest: 25,
    optionValue: 120000,
    optionChance: 35,
    start: "10:00",
    end: "21:30",
    weekendMode: "small",
    commute: 35,
    tech: 76,
    leadership: 63,
    growth: 6,
    housingRate: 7,
    suppFund: 4000,
  },
];

let offers = structuredClone(demoOffers);
let activeOffer = 0;
let scenario = "average";
let questionIndex = 0;
let charts = {};
let answers = {};

const questions = [
  {
    key: "goal",
    title: "你最想优化的是钱、时间，还是履历确定性？",
    hint: "如果目标是短期现金流，现金占比和税后月收入权重应该更高；如果目标是职业跳跃，技术水平和领导力权重值得上调。",
    options: ["现金优先", "时间优先", "成长优先"],
  },
  {
    key: "bonus",
    title: "年终奖和绩效有没有明确写进合同？",
    hint: "没写进合同的奖金更适合放进平均和最好情况，最坏情况应保守估计。这样不会被漂亮总包误导。",
    options: ["写进合同", "口头承诺", "不确定"],
  },
  {
    key: "equity",
    title: "股权是 RSU、期权，还是虚拟股？",
    hint: "RSU 可以按折扣后的确定权益处理；期权需要看行权价、退出路径和归属节奏，建议单独算变废纸场景。",
    options: ["RSU 为主", "期权为主", "混合权益"],
  },
  {
    key: "workload",
    title: "你能接受的工作强度上限是多少？",
    hint: "大小周、晚下班和通勤会显著压低时薪。高薪但高工时的 offer，需要用时薪和忙碌指数一起看。",
    options: ["严格双休", "偶尔加班", "高强度可接受"],
  },
  {
    key: "leverage",
    title: "这份工作对下一跳的技术和管理杠杆有多大？",
    hint: "薪酬不是唯一分数。核心团队、好老板、可迁移技术栈，往往会改变两三年后的谈薪能力。",
    options: ["技术成长", "管理成长", "稳定执行"],
  },
  {
    key: "risk",
    title: "你愿意为高上限承担多大波动？",
    hint: "最好情况和最坏情况差距越大，风险指数越高。风险不是坏事，但要和你的现金压力匹配。",
    options: ["低波动", "中等波动", "追求上限"],
  },
  {
    key: "tax",
    title: "要不要把个税和公积金纳入默认口径？",
    hint: "税后结果更贴近日常体感。这里先用中国大陆工资薪金的简化累计税率估算，精算时还要加专项附加扣除。",
    options: ["看税后", "看税前", "两者都看"],
  },
];

const fields = [
  ["name", "Offer 名称", "text"],
  ["city", "城市", "text"],
  ["monthly", "月薪", "number"],
  ["salaryMonths", "薪数", "number"],
  ["bonusWorst", "最坏奖金月数", "number"],
  ["bonusAvg", "平均奖金月数", "number"],
  ["bonusBest", "最好奖金月数", "number"],
  ["performance", "绩效系数", "number", "0.01"],
  ["equityAnnual", "每年股权价值", "number"],
  ["equityVest", "年度归属比例 %", "number"],
  ["optionValue", "期权潜在年价值", "number"],
  ["optionChance", "期权兑现概率 %", "number"],
  ["start", "上班时间", "time"],
  ["end", "下班时间", "time"],
  ["weekendMode", "周末制度", "select"],
  ["commute", "单程通勤分钟", "number"],
  ["tech", "技术水平指数", "number"],
  ["leadership", "领导力指数", "number"],
  ["growth", "年涨薪 %", "number"],
  ["housingRate", "公积金比例 %", "number"],
  ["suppFund", "补充公积金/月", "number"],
];

const weekendLabels = {
  none: "双休",
  small: "大小周",
  full: "单休",
};

function money(value) {
  if (!Number.isFinite(value)) return "¥0";
  return `¥${Math.round(value).toLocaleString("zh-CN")}`;
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function timeToMinutes(time) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function weekdayCount(mode) {
  if (mode === "small") return 23.75;
  if (mode === "full") return 26;
  return 21.75;
}

function annualTax(income, housingRate = 0, suppFund = 0) {
  const socialDeduction = Math.min(income * (housingRate / 100), 36000) + suppFund * 12;
  const taxable = Math.max(0, income - 60000 - socialDeduction);
  const brackets = [
    [36000, 0.03, 0],
    [144000, 0.1, 2520],
    [300000, 0.2, 16920],
    [420000, 0.25, 31920],
    [660000, 0.3, 52920],
    [960000, 0.35, 85920],
    [Infinity, 0.45, 181920],
  ];
  const [, rate, quick] = brackets.find(([limit]) => taxable <= limit);
  return taxable * rate - quick;
}

function calculateOffer(offer, year = 1) {
  const growthMultiplier = Math.pow(1 + offer.growth / 100, year - 1);
  const monthly = offer.monthly * growthMultiplier;
  const cashBase = monthly * offer.salaryMonths * offer.performance;
  const bonus = {
    worst: monthly * offer.bonusWorst,
    average: monthly * offer.bonusAvg,
    best: monthly * offer.bonusBest,
  };
  const equity = offer.equityAnnual * growthMultiplier * (offer.equityVest / 25);
  const optionExpected = offer.optionValue * growthMultiplier * (offer.optionChance / 100);
  const totals = {
    worst: cashBase + bonus.worst + equity * 0.55,
    average: cashBase + bonus.average + equity + optionExpected,
    best: cashBase + bonus.best + equity + offer.optionValue * growthMultiplier,
  };
  const workHours = monthlyWorkHours(offer);
  const tax = annualTax(cashBase + bonus.average, offer.housingRate, offer.suppFund);
  const afterTax = totals.average - tax;
  const cashRatio = ((cashBase + bonus.average) / totals.average) * 100;
  const riskGap = ((totals.best - totals.worst) / Math.max(totals.average, 1)) * 100;
  const payIndex = clamp((totals.average / 900000) * 100);
  const riskIndex = clamp(riskGap);
  const busyIndex = clamp((workHours / 260) * 100);
  const weights = getScoreWeights();
  const payScore = answers.tax === "看税后" ? clamp((afterTax / 760000) * 100) : payIndex;
  const score = clamp(
    payScore * weights.pay +
      (100 - riskIndex) * weights.risk +
      (100 - busyIndex) * weights.busy +
      offer.tech * weights.tech +
      offer.leadership * weights.leadership,
  );

  return {
    cashBase,
    equity,
    optionExpected,
    totals,
    tax,
    afterTax,
    hourly: totals.average / (workHours * 12),
    workHours,
    cashRatio,
    equityRatio: 100 - cashRatio,
    payIndex,
    payScore,
    riskIndex,
    busyIndex,
    score,
  };
}

function getScoreWeights() {
  const weights = { pay: 0.34, risk: 0.18, busy: 0.18, tech: 0.16, leadership: 0.14 };
  if (answers.goal === "现金优先") Object.assign(weights, { pay: 0.46, risk: 0.18, busy: 0.14, tech: 0.12, leadership: 0.1 });
  if (answers.goal === "时间优先") Object.assign(weights, { pay: 0.28, risk: 0.16, busy: 0.32, tech: 0.13, leadership: 0.11 });
  if (answers.goal === "成长优先") Object.assign(weights, { pay: 0.26, risk: 0.13, busy: 0.12, tech: 0.27, leadership: 0.22 });
  if (answers.workload === "严格双休") weights.busy += 0.06;
  if (answers.risk === "低波动") weights.risk += 0.06;
  if (answers.risk === "追求上限") weights.pay += 0.04;
  if (answers.leverage === "技术成长") weights.tech += 0.05;
  if (answers.leverage === "管理成长") weights.leadership += 0.05;
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  return Object.fromEntries(Object.entries(weights).map(([key, value]) => [key, value / total]));
}

function monthlyWorkHours(offer) {
  const daily = Math.max(0, (timeToMinutes(offer.end) - timeToMinutes(offer.start) - 90) / 60);
  return daily * weekdayCount(offer.weekendMode) + (offer.commute * 2 * weekdayCount(offer.weekendMode)) / 60;
}

function getBestOffer() {
  return offers
    .map((offer, index) => ({ offer, index, calc: calculateOffer(offer) }))
    .sort((a, b) => b.calc.score - a.calc.score)[0];
}

function renderSummary() {
  const best = getBestOffer();
  const all = offers.map((offer) => calculateOffer(offer));
  const topTotal = Math.max(...all.map((item) => item.totals.average));
  const lowestRisk = Math.min(...all.map((item) => item.riskIndex));
  const bestHourly = Math.max(...all.map((item) => item.hourly));

  document.querySelector("#summaryGrid").innerHTML = [
    ["综合最佳", best.offer.name, `${Math.round(best.calc.score)} 分`],
    ["平均总包最高", money(topTotal), "含现金、股权和期权期望值"],
    ["时薪最高", money(bestHourly), "按含通勤工作时间估算"],
    ["最低风险", `${Math.round(lowestRisk)} / 100`, "最好与最坏差距越小越稳"],
  ]
    .map(
      ([label, value, note]) => `
      <article class="metric">
        <span>${label}</span>
        <strong>${value}</strong>
        <small>${note}</small>
      </article>
    `,
    )
    .join("");
}

function renderTabs() {
  document.querySelector("#offerTabs").innerHTML = offers
    .map((offer, index) => {
      const calc = calculateOffer(offer);
      return `
        <button class="offer-tab ${index === activeOffer ? "active" : ""}" data-index="${index}" type="button">
          <strong>${offer.name}</strong>
          <span>${money(calc.totals.average)} · ${Math.round(calc.score)} 分</span>
        </button>
      `;
    })
    .join("");

  document.querySelectorAll(".offer-tab").forEach((button) => {
    button.addEventListener("click", () => {
      activeOffer = Number(button.dataset.index);
      render();
    });
  });
}

function renderForm() {
  const offer = offers[activeOffer];
  document.querySelector("#offerForm").innerHTML =
    fields
      .map(([key, label, type, step]) => {
        if (type === "select") {
          return `
            <div class="field">
              <label for="${key}">${label}</label>
              <select id="${key}" name="${key}">
                ${Object.entries(weekendLabels)
                  .map(
                    ([value, text]) =>
                      `<option value="${value}" ${offer[key] === value ? "selected" : ""}>${text}</option>`,
                  )
                  .join("")}
              </select>
            </div>
          `;
        }
        return `
          <div class="field ${key === "name" ? "wide" : ""}">
            <label for="${key}">${label}</label>
            <input id="${key}" name="${key}" type="${type}" value="${offer[key]}" ${step ? `step="${step}"` : ""} />
          </div>
        `;
      })
      .join("") +
    `
      <div class="form-actions">
        <button class="ghost-button" id="duplicateOffer" type="button"><i data-lucide="copy"></i>复制</button>
        <button class="ghost-button" id="deleteOffer" type="button"><i data-lucide="trash-2"></i>删除</button>
      </div>
    `;

  document.querySelectorAll("#offerForm input, #offerForm select").forEach((input) => {
    input.addEventListener("input", (event) => {
      const key = event.target.name;
      const field = fields.find(([fieldKey]) => fieldKey === key);
      offers[activeOffer][key] =
        field[2] === "number" ? Number(event.target.value || 0) : event.target.value;
      render({ keepForm: true });
    });
  });

  document.querySelector("#duplicateOffer").addEventListener("click", () => {
    const copy = structuredClone(offers[activeOffer]);
    copy.name = `${copy.name} 副本`;
    offers.push(copy);
    activeOffer = offers.length - 1;
    render();
  });

  document.querySelector("#deleteOffer").addEventListener("click", () => {
    if (offers.length === 1) return;
    offers.splice(activeOffer, 1);
    activeOffer = Math.max(0, activeOffer - 1);
    render();
  });
}

function renderQuestion() {
  const question = questions[questionIndex];
  const activeAnswer = answers[question.key];
  document.querySelector("#questionStep").textContent = `${questionIndex + 1} / ${questions.length}`;
  document.querySelector("#progressBar").style.width = `${((questionIndex + 1) / questions.length) * 100}%`;
  document.querySelector("#questionTitle").textContent = question.title;
  document.querySelector("#questionHint").textContent = question.hint;
  let choiceRow = document.querySelector("#choiceRow");
  if (!choiceRow) {
    choiceRow = document.createElement("div");
    choiceRow.id = "choiceRow";
    choiceRow.className = "choice-row";
    document.querySelector(".question-actions").before(choiceRow);
  }
  choiceRow.innerHTML = question.options
    .map(
      (option) => `
      <button class="choice-button ${activeAnswer === option ? "active" : ""}" data-answer="${option}" type="button">
        ${option}
      </button>
    `,
    )
    .join("");
  choiceRow.querySelectorAll(".choice-button").forEach((button) => {
    button.addEventListener("click", () => {
      answers[question.key] = button.dataset.answer;
      render();
    });
  });
  document.querySelector("#prevQuestion").disabled = questionIndex === 0;
  document.querySelector("#nextQuestion").innerHTML =
    questionIndex === questions.length - 1
      ? '回到开始 <i data-lucide="rotate-ccw"></i>'
      : '下一步 <i data-lucide="chevron-right"></i>';
}

function renderAdvice() {
  const best = getBestOffer();
  const active = calculateOffer(offers[activeOffer]);
  const advice = [];
  if (answers.goal) advice.push(`你的当前偏好是「${answers.goal}」，综合分权重已经随之调整。`);
  if (active.cashRatio < 70) advice.push("当前选中 offer 权益占比较高，建议重点确认归属、离职处理和变现路径。");
  if (answers.bonus === "口头承诺" || answers.bonus === "不确定") advice.push("奖金确定性偏弱时，建议把平均奖金月数下调，再看推荐是否变化。");
  if (answers.equity === "期权为主") advice.push("期权为主的方案要把行权价、退出窗口和离职失效条款问清楚。");
  if (active.busyIndex > 75) advice.push("忙碌指数偏高，谈判时可以把弹性办公、调休和团队节奏问细。");
  if (active.riskIndex > 45) advice.push("上下限差距较大，最好用最坏情况判断房贷、储蓄和家庭现金流是否稳得住。");
  advice.push(`${best.offer.name} 目前综合分最高，但最终权重应跟你的阶段目标绑定。`);
  document.querySelector("#adviceList").innerHTML = advice.map((item) => `<li>${item}</li>`).join("");
}

function chartOptions(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { boxWidth: 12, color: "#3c4744", font: { weight: 700 } } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${money(ctx.raw)}` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#66716d" } },
      y: { ticks: { color: "#66716d", callback: (value) => `${Math.round(value / 10000)}万` } },
    },
    ...extra,
  };
}

function renderCharts() {
  const years = ["第1年", "第2年", "第3年", "第4年", "第5年"];
  const lineData = {
    labels: years,
    datasets: offers.map((offer, index) => ({
      label: offer.name,
      data: years.map((_, yearIndex) => calculateOffer(offer, yearIndex + 1).totals[scenario]),
      borderColor: colorSet[index % colorSet.length],
      backgroundColor: colorSet[index % colorSet.length],
      tension: 0.28,
      borderWidth: 3,
      pointRadius: 3,
    })),
  };

  const barData = {
    labels: offers.map((offer) => offer.name),
    datasets: [
      {
        label: "现金",
        data: offers.map((offer) => calculateOffer(offer).cashBase + offer.monthly * offer.bonusAvg),
        backgroundColor: "#14746f",
      },
      {
        label: "股权",
        data: offers.map((offer) => calculateOffer(offer).equity),
        backgroundColor: "#3465d9",
      },
      {
        label: "期权期望",
        data: offers.map((offer) => calculateOffer(offer).optionExpected),
        backgroundColor: "#c84c5d",
      },
    ],
  };

  const radarData = {
    labels: ["薪酬", "低风险", "低忙碌", "技术", "领导力"],
    datasets: offers.map((offer, index) => {
      const calc = calculateOffer(offer);
      return {
        label: offer.name,
        data: [
          calc.payIndex,
          100 - calc.riskIndex,
          100 - calc.busyIndex,
          offer.tech,
          offer.leadership,
        ],
        borderColor: colorSet[index % colorSet.length],
        backgroundColor: `${colorSet[index % colorSet.length]}28`,
        pointBackgroundColor: colorSet[index % colorSet.length],
      };
    }),
  };

  if (!charts.line) {
    charts.line = new Chart(document.querySelector("#lineChart"), {
      type: "line",
      data: lineData,
      options: chartOptions(),
    });
    charts.bar = new Chart(document.querySelector("#barChart"), {
      type: "bar",
      data: barData,
      options: chartOptions({
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { color: "#66716d" } },
          y: {
            stacked: true,
            ticks: { color: "#66716d", callback: (value) => `${Math.round(value / 10000)}万` },
          },
        },
      }),
    });
    charts.radar = new Chart(document.querySelector("#radarChart"), {
      type: "radar",
      data: radarData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { boxWidth: 12, color: "#3c4744", font: { weight: 700 } } } },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: { display: false },
            pointLabels: { color: "#3c4744", font: { weight: 800 } },
            grid: { color: "#d8dfdc" },
            angleLines: { color: "#d8dfdc" },
          },
        },
      },
    });
  } else {
    charts.line.data = lineData;
    charts.bar.data = barData;
    charts.radar.data = radarData;
    Object.values(charts).forEach((chart) => chart.update());
  }
}

function bindStaticEvents() {
  document.querySelector("#addOffer").addEventListener("click", () => {
    offers.push({
      ...structuredClone(demoOffers[0]),
      name: `新 Offer ${offers.length + 1}`,
    });
    activeOffer = offers.length - 1;
    render();
  });

  document.querySelector("#resetDemo").addEventListener("click", () => {
    offers = structuredClone(demoOffers);
    activeOffer = 0;
    questionIndex = 0;
    answers = {};
    render();
  });

  document.querySelector("#prevQuestion").addEventListener("click", () => {
    questionIndex = Math.max(0, questionIndex - 1);
    render();
  });

  document.querySelector("#nextQuestion").addEventListener("click", () => {
    questionIndex = questionIndex === questions.length - 1 ? 0 : questionIndex + 1;
    render();
  });

  document.querySelectorAll("[data-scenario]").forEach((button) => {
    button.addEventListener("click", () => {
      scenario = button.dataset.scenario;
      document.querySelectorAll("[data-scenario]").forEach((item) => {
        item.classList.toggle("active", item.dataset.scenario === scenario);
      });
      renderCharts();
    });
  });
}

function render(options = {}) {
  renderSummary();
  renderTabs();
  if (!options.keepForm) renderForm();
  renderQuestion();
  renderAdvice();
  renderCharts();
  lucide.createIcons();
}

bindStaticEvents();
render();
