(function () {
  const charts = {};
  const AGE_ORDER = ["15-24", "25-34", "35-44", "45-54", "55-59", "60+"];
  const statusIds = ["graduate-status", "income-status", "paygap-status", "pyramid-status"];
  const formatInt = new Intl.NumberFormat("en-HK", { maximumFractionDigits: 0 });
  const formatOne = new Intl.NumberFormat("en-HK", { maximumFractionDigits: 1 });

  initNavigation();
  initReveal();
  setFooterYear();
  initInteractiveCharts();

  function initNavigation() {
    const navToggle = document.querySelector(".nav-toggle");
    const navLinks = document.querySelector(".nav-links");
    const navAnchors = document.querySelectorAll(".nav-links a");
    const sections = document.querySelectorAll("main section[id]");

    if (navToggle && navLinks) {
      navToggle.addEventListener("click", function () {
        const isOpen = navLinks.classList.toggle("is-open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
      });

      navAnchors.forEach(function (anchor) {
        anchor.addEventListener("click", function () {
          navLinks.classList.remove("is-open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    if (sections.length > 0 && navAnchors.length > 0 && "IntersectionObserver" in window) {
      const idToLink = new Map();
      navAnchors.forEach(function (anchor) {
        const id = anchor.getAttribute("href").replace("#", "");
        idToLink.set(id, anchor);
      });

      const sectionObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;

            navAnchors.forEach(function (link) {
              link.removeAttribute("aria-current");
            });

            const active = idToLink.get(entry.target.id);
            if (active) active.setAttribute("aria-current", "true");
          });
        },
        { threshold: 0.45 }
      );

      sections.forEach(function (section) {
        sectionObserver.observe(section);
      });
    }
  }

  function initReveal() {
    const revealTargets = document.querySelectorAll(".reveal");

    if (revealTargets.length === 0) return;

    if ("IntersectionObserver" in window) {
      const revealObserver = new IntersectionObserver(
        function (entries, observer) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.18 }
      );

      revealTargets.forEach(function (target) {
        revealObserver.observe(target);
      });
    } else {
      revealTargets.forEach(function (target) {
        target.classList.add("is-visible");
      });
    }
  }

  function setFooterYear() {
    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  async function initInteractiveCharts() {
    clearAllStatus();

    if (typeof Chart === "undefined") {
      showAllStatus("Chart library failed to load. Check internet connection and refresh.");
      return;
    }

    const tips = location.protocol === "file:" ? " Use a local server (for example VS Code Live Server)." : "";

    const paths = {
      graduates: "data/PBI_csv/Total Graduates 依據 Broad Academic Programme Category 與 Sex.csv",
      income: "data/PBI_csv/Median Income by Age Group and Sex.csv",
      payGapYearAge: "data/PBI_csv/Pay Gap % 依據 Year 與 AgeGroup.csv",
      payGapYear: "data/PBI_csv/Pay Gap % 依據 Year.csv",
      pyramid: "data/PBI_csv/Population (thousands) 的總和 依據 Age groups 與 Sex.csv"
    };

    const loaded = {};

    loaded.graduates = await tryLoadCsv(paths.graduates, "graduate-status", tips);
    loaded.income = await tryLoadCsv(paths.income, "income-status", tips);
    loaded.payGapYearAge = await tryLoadCsv(paths.payGapYearAge, "paygap-status", tips);
    loaded.payGapYear = await tryLoadCsv(paths.payGapYear, "paygap-status", tips);
    loaded.pyramid = await tryLoadCsv(paths.pyramid, "pyramid-status", tips);

    if (loaded.graduates) buildGraduateChart(loaded.graduates);
    if (loaded.income) buildIncomeChart(loaded.income);
    if (loaded.payGapYearAge && loaded.payGapYear) buildPayGapCharts(loaded.payGapYearAge, loaded.payGapYear);
    if (loaded.pyramid) buildPopulationPyramidChart(loaded.pyramid);
  }

  async function tryLoadCsv(path, statusId, tips) {
    try {
      return await loadCsv(path);
    } catch (error) {
      setStatus(statusId, "Unable to load CSV: " + path + "." + tips);
      return null;
    }
  }

  async function loadCsv(path) {
    const response = await fetch(encodeURI(path), { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Failed to load " + path + " (" + response.status + ")");
    }
    const text = await response.text();
    return parseCsv(text);
  }

  function parseCsv(text) {
    const lines = text
      .replace(/\uFEFF/g, "")
      .split(/\r?\n/)
      .filter(function (line) {
        return line.trim() !== "";
      });

    if (lines.length === 0) return [];

    const headers = parseCsvRow(lines[0]);
    return lines.slice(1).map(function (line) {
      const row = parseCsvRow(line);
      const item = {};
      headers.forEach(function (header, index) {
        item[header.trim()] = (row[index] || "").trim();
      });
      return item;
    });
  }

  function parseCsvRow(line) {
    const row = [];
    let value = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];

      if (inQuotes) {
        if (char === '"') {
          if (line[i + 1] === '"') {
            value += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          value += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        row.push(value);
        value = "";
      } else {
        value += char;
      }
    }

    row.push(value);
    return row;
  }

  function buildGraduateChart(rows) {
    const select = document.getElementById("grad-sort");
    if (!select) return;

    const summary = new Map();

    rows.forEach(function (row) {
      const category = row["Broad Academic Programme Category"];
      const sex = row["Sex"];
      const value = toNumber(row["Total Graduates"] || row["Number of Graduates (Headcount) 的總和"]);

      if (!category || !sex || value === null) return;
      if (!summary.has(category)) summary.set(category, { Female: 0, Male: 0 });
      summary.get(category)[sex] = value;
    });

    function orderCategories(mode) {
      const categories = Array.from(summary.keys());

      if (mode === "alpha") {
        return categories.sort();
      }

      if (mode === "female-adv") {
        return categories.sort(function (a, b) {
          const diffA = summary.get(a).Female - summary.get(a).Male;
          const diffB = summary.get(b).Female - summary.get(b).Male;
          return diffB - diffA;
        });
      }

      return categories.sort(function (a, b) {
        const totalA = summary.get(a).Female + summary.get(a).Male;
        const totalB = summary.get(b).Female + summary.get(b).Male;
        return totalB - totalA;
      });
    }

    function render() {
      const categories = orderCategories(select.value);
      const female = categories.map(function (cat) {
        return summary.get(cat).Female;
      });
      const male = categories.map(function (cat) {
        return summary.get(cat).Male;
      });

      destroyChart("graduates");
      charts.graduates = new Chart(document.getElementById("graduateChart"), {
        type: "bar",
        data: {
          labels: categories,
          datasets: [
            {
              label: "Female",
              data: female,
              backgroundColor: "rgba(42, 157, 143, 0.8)",
              borderColor: "rgba(42, 157, 143, 1)",
              borderWidth: 1
            },
            {
              label: "Male",
              data: male,
              backgroundColor: "rgba(29, 53, 87, 0.82)",
              borderColor: "rgba(29, 53, 87, 1)",
              borderWidth: 1
            }
          ]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "top" },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return context.dataset.label + ": " + formatInt.format(context.parsed.x);
                }
              }
            }
          },
          scales: {
            x: {
              beginAtZero: true,
              title: { display: true, text: "Graduates (headcount)" }
            },
            y: {
              ticks: { autoSkip: false }
            }
          }
        }
      });
    }

    select.addEventListener("change", render);
    render();
  }

  function buildIncomeChart(rows) {
    const checkbox = document.getElementById("income-show-ratio");
    if (!checkbox) return;

    const incomeMap = new Map();
    AGE_ORDER.forEach(function (age) {
      incomeMap.set(age, { Female: null, Male: null });
    });

    rows.forEach(function (row) {
      const age = row["AgeGroup"];
      const sex = row["Sex"];
      const value = toNumber(row["Median Income 的總和"]);
      if (!incomeMap.has(age) || value === null) return;
      incomeMap.get(age)[sex] = value;
    });

    const maleIncome = AGE_ORDER.map(function (age) {
      return incomeMap.get(age).Male;
    });
    const femaleIncome = AGE_ORDER.map(function (age) {
      return incomeMap.get(age).Female;
    });
    const ratioData = AGE_ORDER.map(function (age) {
      const group = incomeMap.get(age);
      if (!group || !group.Male || !group.Female) return null;
      return (group.Female / group.Male) * 100;
    });

    destroyChart("income");
    charts.income = new Chart(document.getElementById("incomeChart"), {
      data: {
        labels: AGE_ORDER,
        datasets: [
          {
            type: "bar",
            label: "Male median income",
            data: maleIncome,
            backgroundColor: "rgba(29, 53, 87, 0.8)",
            borderColor: "rgba(29, 53, 87, 1)",
            borderWidth: 1,
            yAxisID: "y"
          },
          {
            type: "bar",
            label: "Female median income",
            data: femaleIncome,
            backgroundColor: "rgba(42, 157, 143, 0.8)",
            borderColor: "rgba(42, 157, 143, 1)",
            borderWidth: 1,
            yAxisID: "y"
          },
          {
            type: "line",
            label: "Female/Male ratio (%)",
            data: ratioData,
            yAxisID: "y1",
            borderColor: "rgba(230, 126, 34, 1)",
            backgroundColor: "rgba(230, 126, 34, 0.2)",
            pointRadius: 3,
            pointHoverRadius: 5,
            tension: 0.25,
            hidden: !checkbox.checked
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "top" },
          tooltip: {
            callbacks: {
              label: function (context) {
                if (context.dataset.yAxisID === "y1") {
                  return context.dataset.label + ": " + formatOne.format(context.parsed.y) + "%";
                }
                return context.dataset.label + ": HK$ " + formatInt.format(context.parsed.y);
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: "Median income (HK$)" }
          },
          y1: {
            position: "right",
            min: 65,
            max: 105,
            grid: { drawOnChartArea: false },
            title: { display: true, text: "Female/Male ratio (%)" }
          }
        }
      }
    });

    checkbox.addEventListener("change", function () {
      charts.income.data.datasets[2].hidden = !checkbox.checked;
      charts.income.update();
    });
  }

  function buildPayGapCharts(yearAgeRows, yearRows) {
    const yearSelect = document.getElementById("paygap-year");
    if (!yearSelect) return;

    const years = Array.from(
      new Set(
        yearAgeRows
          .map(function (row) {
            return toNumber(row["Year"]);
          })
          .filter(function (year) {
            return year !== null;
          })
      )
    ).sort(function (a, b) {
      return a - b;
    });

    yearSelect.innerHTML = "";
    years.forEach(function (year) {
      const option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year);
      yearSelect.appendChild(option);
    });

    function renderBySelectedYear() {
      const selectedYear = toNumber(yearSelect.value);
      const rowMap = new Map();

      yearAgeRows.forEach(function (row) {
        const year = toNumber(row["Year"]);
        const age = row["AgeGroup"];
        const value = toNumber(row["Pay Gap %"]);
        if (year === selectedYear && age && value !== null) {
          rowMap.set(age, value);
        }
      });

      const labels = AGE_ORDER.filter(function (age) {
        return rowMap.has(age);
      });
      const values = labels.map(function (age) {
        return rowMap.get(age);
      });

      destroyChart("payGapByAge");
      charts.payGapByAge = new Chart(document.getElementById("payGapByAgeChart"), {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Pay Gap % (Female income as % of male)",
              data: values,
              backgroundColor: "rgba(42, 157, 143, 0.82)",
              borderColor: "rgba(42, 157, 143, 1)",
              borderWidth: 1
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "top" },
            title: { display: true, text: "Pay Gap % by age group in " + selectedYear },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return "Pay Gap %: " + formatOne.format(context.parsed.y) + "%";
                }
              }
            }
          },
          scales: {
            y: {
              min: 65,
              max: 102,
              title: { display: true, text: "Percentage (%)" }
            }
          }
        }
      });
    }

    yearSelect.addEventListener("change", renderBySelectedYear);
    renderBySelectedYear();

    const ageGroups = AGE_ORDER.filter(function (age) {
      return yearAgeRows.some(function (row) {
        return row["AgeGroup"] === age;
      });
    });

    const palette = [
      "#2a9d8f",
      "#e76f51",
      "#264653",
      "#f4a261",
      "#457b9d",
      "#8d99ae"
    ];

    const trendDatasets = ageGroups.map(function (age, idx) {
      return {
        label: age,
        data: years.map(function (year) {
          const found = yearAgeRows.find(function (row) {
            return toNumber(row["Year"]) === year && row["AgeGroup"] === age;
          });
          return found ? toNumber(found["Pay Gap %"]) : null;
        }),
        borderColor: palette[idx % palette.length],
        backgroundColor: palette[idx % palette.length],
        tension: 0.22,
        pointRadius: 2,
        pointHoverRadius: 4
      };
    });

    trendDatasets.push({
      label: "Overall",
      data: years.map(function (year) {
        const found = yearRows.find(function (row) {
          return toNumber(row["Year"]) === year;
        });
        return found ? toNumber(found["Pay Gap %"]) : null;
      }),
      borderColor: "#111827",
      backgroundColor: "#111827",
      borderDash: [7, 5],
      tension: 0.15,
      pointRadius: 3,
      pointHoverRadius: 5,
      borderWidth: 2
    });

    destroyChart("payGapTrend");
    charts.payGapTrend = new Chart(document.getElementById("payGapTrendChart"), {
      type: "line",
      data: {
        labels: years,
        datasets: trendDatasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "nearest", intersect: false },
        plugins: {
          legend: { position: "bottom" },
          title: { display: true, text: "Pay Gap % trend by age group" },
          tooltip: {
            callbacks: {
              label: function (context) {
                return context.dataset.label + ": " + formatOne.format(context.parsed.y) + "%";
              }
            }
          }
        },
        scales: {
          y: {
            min: 65,
            max: 102,
            title: { display: true, text: "Percentage (%)" }
          }
        }
      }
    });
  }

  function buildPopulationPyramidChart(rows) {
    const modeSelect = document.getElementById("pyramid-mode");
    if (!modeSelect) return;

    const groupMap = new Map();

    rows.forEach(function (row) {
      const age = row["Age groups"];
      const sex = row["Sex"];
      const value = toNumber(row["Population (thousands) 的總和"]);

      if (!age || !sex || value === null) return;
      if (!groupMap.has(age)) groupMap.set(age, { Male: 0, Female: 0 });
      groupMap.get(age)[sex] = value;
    });

    const labels = Array.from(groupMap.keys()).sort(function (a, b) {
      return ageStartValue(a) - ageStartValue(b);
    });

    const maleRaw = labels.map(function (label) {
      return groupMap.get(label).Male;
    });
    const femaleRaw = labels.map(function (label) {
      return groupMap.get(label).Female;
    });

    const totalMale = maleRaw.reduce(function (sum, value) {
      return sum + value;
    }, 0);
    const totalFemale = femaleRaw.reduce(function (sum, value) {
      return sum + value;
    }, 0);

    function valuesByMode(mode) {
      if (mode === "share") {
        return {
          male: maleRaw.map(function (value) {
            return -((value / totalMale) * 100);
          }),
          female: femaleRaw.map(function (value) {
            return (value / totalFemale) * 100;
          }),
          xTitle: "Share within each sex (%)",
          format: function (value) {
            return formatOne.format(value) + "%";
          },
          min: -10,
          max: 10
        };
      }

      const maxValue = Math.max.apply(
        null,
        maleRaw.concat(femaleRaw)
      );

      return {
        male: maleRaw.map(function (value) {
          return -value;
        }),
        female: femaleRaw,
        xTitle: "Population (thousands)",
        format: function (value) {
          return formatOne.format(value) + "k";
        },
        min: -Math.ceil(maxValue / 100) * 100,
        max: Math.ceil(maxValue / 100) * 100
      };
    }

    function render() {
      const mode = modeSelect.value;
      const config = valuesByMode(mode);

      destroyChart("pyramid");
      charts.pyramid = new Chart(document.getElementById("pyramidChart"), {
        type: "bar",
        data: {
          labels: labels,
          datasets: [
            {
              label: "Male",
              data: config.male,
              backgroundColor: "rgba(29, 53, 87, 0.82)",
              borderColor: "rgba(29, 53, 87, 1)",
              borderWidth: 1,
              stack: "population"
            },
            {
              label: "Female",
              data: config.female,
              backgroundColor: "rgba(42, 157, 143, 0.82)",
              borderColor: "rgba(42, 157, 143, 1)",
              borderWidth: 1,
              stack: "population"
            }
          ]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { position: "top" },
            tooltip: {
              callbacks: {
                label: function (context) {
                  const value = Math.abs(context.parsed.x);
                  return context.dataset.label + ": " + config.format(value);
                }
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              min: config.min,
              max: config.max,
              title: { display: true, text: config.xTitle },
              ticks: {
                callback: function (value) {
                  return config.format(Math.abs(value));
                }
              },
              grid: {
                color: function (ctx) {
                  if (ctx.tick && ctx.tick.value === 0) return "#4b5563";
                  return "rgba(107, 114, 128, 0.16)";
                },
                lineWidth: function (ctx) {
                  return ctx.tick && ctx.tick.value === 0 ? 1.6 : 1;
                }
              }
            },
            y: {
              stacked: true,
              ticks: { autoSkip: false }
            }
          }
        }
      });
    }

    modeSelect.addEventListener("change", render);
    render();
  }

  function toNumber(value) {
    if (value === undefined || value === null) return null;
    const num = Number(String(value).replace(/,/g, "").trim());
    return Number.isFinite(num) ? num : null;
  }

  function ageStartValue(label) {
    if (!label) return 999;
    if (label.indexOf("≥") !== -1) return 85;
    const match = label.match(/\d+/);
    return match ? Number(match[0]) : 999;
  }

  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      charts[key] = null;
    }
  }

  function setStatus(id, message) {
    const el = document.getElementById(id);
    if (!el) return;

    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }

    el.textContent = message;
    el.hidden = false;
  }

  function clearAllStatus() {
    statusIds.forEach(function (id) {
      setStatus(id, "");
    });
  }

  function showAllStatus(message) {
    statusIds.forEach(function (id) {
      setStatus(id, message);
    });
  }
})();
