(function () {
  "use strict";

  var EVERYDAY_DRILL = "midfielder-drills";

  var DRILLS = {
    "midfielder-drills": {
      name: "Midfielder drills",
      minutes: "~40 min",
      description:
        "Dribble a turn right after a wall pass, then transition into running as soon as you receive the ball, " +
        "using a cone set 10–15 yards away — 20 minutes. Then transition into a long pass, 40–50 yards, for " +
        "10 minutes. Finish by transitioning into a shot on the opposite corner of the goal from where you are: " +
        "cut in while dribbling and shoot into the far corner — 10 minutes."
    },
    "target-practice": {
      name: "Target practice w/ goal",
      minutes: "Saturday focus",
      description:
        "Shooting practice aimed at specific targets or corners of the goal (cones, a rebounder, or a coach’s " +
        "call-out) to build shot accuracy under a bit of pressure, rather than just power."
    },
    "speed-ladder": {
      name: "Speed ladder",
      minutes: "Sun / Tue / Thu focus",
      description:
        "Agility ladder work: lateral high knees, hop scotch, single-foot hops, lateral shuffle, lateral " +
        "in-and-out, linear run-through, in-in-out-out, and side step. Builds footwork speed and coordination."
    },
    "tight-turns": {
      name: "Tight spaced turns",
      minutes: "Sun / Tue / Thu focus",
      description:
        "Close-control turning practice in a small area — cones a few feet apart — to build quick, clean " +
        "direction changes under pressure, the way a midfielder has to turn away from a marker in traffic."
    },
    "one-on-one": {
      name: "1 on 1",
      minutes: "Mon / Wed / Fri focus",
      description:
        "Live one-on-one attacking and defending against another player or coach. Works on beating a defender " +
        "with the ball, and on the defensive shape and timing needed to win it back."
    },
    workouts: {
      name: "Workouts",
      minutes: "Mon / Wed / Fri focus",
      description:
        "Strength circuit, 3 sets of 10 reps each: standing squats, squat to jump, tip-toe stretch, tip-toe jump, " +
        "lunge with weights, jumping lunge, and side lunges (each leg) — 15–20 minutes total."
    },
    juggling: {
      name: "Juggling",
      minutes: "20 min · warm-up",
      description:
        "Keep the ball off the ground using feet, thighs, and chest. Builds first touch and ball control. Use " +
        "the smallest ball available — it forces a cleaner touch."
    },
    "wall-passes": {
      name: "Wall passes",
      minutes: "10 min · warm-up",
      description:
        "Pass the ball into a wall and control the rebound, over and over. Builds passing accuracy, weight of " +
        "pass, and a quick first touch under a small ball too."
    },
    "figure-8": {
      name: "Figure 8",
      minutes: "5 min · warm-up",
      description:
        "Dribble the ball in a figure-eight pattern around two cones. Builds close control and comfort turning " +
        "with both feet."
    },
    freestyle: {
      name: "Free style",
      minutes: "5 min · warm-up",
      description:
        "Open, creative ball-control work — whatever move or touch the player wants to try. Keeps the warm-up " +
        "loose and builds confidence on the ball."
    },
    "step-in-fronts": {
      name: "Step in fronts",
      minutes: "20 min · warm-up",
      description:
        "A footwork move where the player steps in front of the ball to change direction, repeated over a " +
        "10-yard stretch. Builds the quick change-of-direction touch a winger needs to beat a defender."
    },
    "interval-running": {
      name: "Interval running — zig zags",
      minutes: "5 min · warm-up",
      description:
        "Short sprint intervals run in a zig-zag pattern. Raises the heart rate and trains change-of-direction " +
        "speed to close out the warm-up."
    }
  };

  var SCHEDULE = [
    { day: "Saturday", focus: "target-practice", also: [] },
    { day: "Sunday", focus: "speed-ladder", also: ["tight-turns"] },
    { day: "Monday", focus: "one-on-one", also: ["workouts"] },
    { day: "Tuesday", focus: "speed-ladder", also: ["tight-turns"] },
    { day: "Wednesday", focus: "one-on-one", also: ["workouts"] },
    { day: "Thursday", focus: "speed-ladder", also: ["tight-turns"] },
    { day: "Friday", focus: "one-on-one", also: ["workouts"] }
  ];

  var GLOSSARY_ORDER = [
    "midfielder-drills",
    "target-practice",
    "speed-ladder",
    "tight-turns",
    "one-on-one",
    "workouts",
    "juggling",
    "wall-passes",
    "figure-8",
    "freestyle",
    "step-in-fronts",
    "interval-running"
  ];

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  function drillPill(key, everyday) {
    var drill = DRILLS[key];
    var btn = el(
      "button",
      "drill-pill" + (everyday ? " is-everyday" : ""),
      drill.name
    );
    btn.type = "button";
    btn.addEventListener("click", function () {
      selectAppPanel("drills");
      openGlossaryItem(key);
    });
    return btn;
  }

  function selectAppPanel(name) {
    document.querySelectorAll(".app-tab").forEach(function (tab) {
      tab.setAttribute("aria-selected", tab.dataset.panel === name ? "true" : "false");
    });
    document.querySelectorAll(".app-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.dataset.panel === name);
    });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function buildAppTabs() {
    document.querySelectorAll(".app-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        selectAppPanel(tab.dataset.panel);
      });
    });
  }

  function buildDayTabs() {
    var tabBar = document.querySelector(".day-tabs");
    var panelHost = document.querySelector(".day-panels");

    SCHEDULE.forEach(function (entry, index) {
      var tab = el("button", "day-tab", entry.day);
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", index === 0 ? "true" : "false");
      tab.dataset.index = String(index);
      tab.addEventListener("click", function () {
        selectDay(index);
      });
      tabBar.appendChild(tab);

      var panel = el("div", "day-panel" + (index === 0 ? " is-active" : ""));
      panel.dataset.index = String(index);

      var card = el("div", "day-card");
      card.appendChild(el("h3", null, entry.day));
      card.appendChild(
        el(
          "p",
          "day-sub",
          "Every day: midfielder drills, plus today's focus."
        )
      );

      var pills = el("div", "drill-pills");
      pills.appendChild(drillPill(EVERYDAY_DRILL, true));
      pills.appendChild(drillPill(entry.focus, false));
      entry.also.forEach(function (key) {
        pills.appendChild(drillPill(key, false));
      });
      card.appendChild(pills);
      panel.appendChild(card);
      panelHost.appendChild(panel);
    });
  }

  function selectDay(index) {
    document.querySelectorAll(".day-tab").forEach(function (tab) {
      tab.setAttribute(
        "aria-selected",
        tab.dataset.index === String(index) ? "true" : "false"
      );
    });
    document.querySelectorAll(".day-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.dataset.index === String(index));
    });
  }

  function buildWeekTable() {
    var body = document.getElementById("weekTableBody");
    SCHEDULE.forEach(function (entry) {
      var row = document.createElement("tr");
      var also = entry.also.map(function (key) {
        return DRILLS[key].name;
      });
      row.appendChild(el("th", null, entry.day));
      row.innerHTML +=
        "<td>" +
        DRILLS[EVERYDAY_DRILL].name +
        "</td><td>" +
        DRILLS[entry.focus].name +
        "</td><td>" +
        (also.length ? also.join(", ") : "—") +
        "</td>";
      body.appendChild(row);
    });
  }

  function buildGlossary() {
    var host = document.getElementById("glossaryAccordion");
    GLOSSARY_ORDER.forEach(function (key) {
      var drill = DRILLS[key];
      var item = el("div", "accordion-item");
      item.id = "drill-" + key;

      var trigger = el(
        "button",
        "accordion-trigger",
        "<span>" + drill.name + "</span><span class=\"chev\">▾</span>"
      );
      trigger.type = "button";
      trigger.setAttribute("aria-expanded", "false");
      trigger.addEventListener("click", function () {
        item.classList.toggle("is-open");
        trigger.setAttribute(
          "aria-expanded",
          item.classList.contains("is-open") ? "true" : "false"
        );
      });

      var panel = el(
        "div",
        "accordion-panel",
        '<p><span class="drill-meta">' +
          drill.minutes +
          "</span>" +
          drill.description +
          "</p>"
      );

      item.appendChild(trigger);
      item.appendChild(panel);
      host.appendChild(item);
    });
  }

  function openGlossaryItem(key) {
    document.querySelectorAll(".accordion-item").forEach(function (item) {
      item.classList.remove("is-open");
      item.querySelector(".accordion-trigger").setAttribute("aria-expanded", "false");
    });
    var target = document.getElementById("drill-" + key);
    if (!target) return;
    target.classList.add("is-open");
    target.querySelector(".accordion-trigger").setAttribute("aria-expanded", "true");
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildAppTabs();
    buildDayTabs();
    buildWeekTable();
    buildGlossary();
  });
})();
