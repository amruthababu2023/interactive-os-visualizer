
const $ = id => document.getElementById(id);

const presets = {
  1: [
    { id: "P1", arrival: 0, burst: 5 },
    { id: "P2", arrival: 1, burst: 3 },
    { id: "P3", arrival: 2, burst: 4 },
    { id: "P4", arrival: 3, burst: 2 }
  ],
  2: [
    { id: "P1", arrival: 0, burst: 5 },
    { id: "P2", arrival: 1, burst: 4 },
    { id: "P3", arrival: 2, burst: 3 },
    { id: "P4", arrival: 3, burst: 2 }
  ]
};

const colors = [
  "#4169f5", "#19b89a", "#8c6cf4", "#ed9c36",
  "#e25e85", "#18a3bd", "#69758b", "#bb70c9"
];

let processes = [];
let result = null;
let currentTime = 0;
let timer = null;

function loadPreset() {
  stop();
  processes = JSON.parse(JSON.stringify(presets[$("preset").value]));
  $("quantum").value = 2;
  $("overhead").value = $("preset").value === "1" ? 0 : 1;

  $("processInputs").innerHTML = processes.map((p, i) => `
    <tr>
      <td><b>${p.id}</b></td>
      <td><input type="number" min="0" value="${p.arrival}"
        data-i="${i}" data-field="arrival"></td>
      <td><input type="number" min="1" value="${p.burst}"
        data-i="${i}" data-field="burst"></td>
    </tr>
  `).join("");

  resetView();
}

function readProcesses() {
  document.querySelectorAll("#processInputs input").forEach(input => {
    const p = processes[Number(input.dataset.i)];
    p[input.dataset.field] = Number(input.value);
  });

  if (!processes.length ||
      processes.some(p =>
        !Number.isInteger(p.arrival) ||
        !Number.isInteger(p.burst) ||
        p.arrival < 0 || p.burst < 1
      )) {
    throw new Error("Arrival must be a non-negative integer and burst must be a positive integer.");
  }

  return JSON.parse(JSON.stringify(processes));
}

// Precalculate the full schedule, then reveal it one millisecond at a time.
function simulate(data, quantum, overhead) {
  if (!Number.isInteger(quantum) || quantum < 1 ||
      !Number.isInteger(overhead) || overhead < 0) {
    throw new Error("Enter a positive integer quantum and a non-negative overhead.");
  }

  const ps = data.map((p, i) => ({
    ...p, index: i, remaining: p.burst,
    firstStart: null, completion: null
  }));

  const arrivals = [...ps].sort(
    (a, b) => a.arrival - b.arrival || a.index - b.index
  );

  const queue = [];
  const segments = [];
  let nextArrival = 0;
  let time = 0;
  let lastProcess = null;
  let switches = 0;
  let switchTime = 0;
  let guard = 0;

  function addArrivals() {
    while (nextArrival < arrivals.length &&
           arrivals[nextArrival].arrival <= time) {
      queue.push(arrivals[nextArrival++]);
    }
  }

  function addSegment(type, process, start, end) {
    if (end <= start) return;
    segments.push({
      type,
      pid: process ? process.id : null,
      index: process ? process.index : -1,
      start,
      end,
      duration: end - start
    });
  }

  while (ps.some(p => p.remaining > 0)) {
    if (++guard > 100000) {
      throw new Error("Simulation exceeded its safety limit.");
    }

    addArrivals();

    if (queue.length === 0) {
      if (nextArrival < arrivals.length) {
        const nextTime = arrivals[nextArrival].arrival;
        addSegment("idle", null, time, nextTime);
        time = nextTime;
        lastProcess = null;
        continue;
      }
      break;
    }

    const p = queue.shift();

    // Charge overhead only when changing directly from one process to another.
    if (lastProcess !== null && lastProcess !== p.id && overhead > 0) {
      addSegment("switch", null, time, time + overhead);
      time += overhead;
      switchTime += overhead;
      switches++;
      addArrivals();
    }

    if (p.firstStart === null) p.firstStart = time;

    const start = time;
    const duration = Math.min(quantum, p.remaining);
    time += duration;
    p.remaining -= duration;

    addSegment("process", p, start, time);

    // Arrivals during this time slice enter the queue before p is requeued.
    addArrivals();

    if (p.remaining > 0) {
      queue.push(p);
    } else {
      p.completion = time;
    }

    lastProcess = p.id;
  }

  const metrics = ps.map(p => {
    const turnaround = p.completion - p.arrival;
    return {
      ...p,
      turnaround,
      waiting: turnaround - p.burst,
      response: p.firstStart - p.arrival
    };
  });

  const average = key =>
    metrics.reduce((sum, p) => sum + p[key], 0) / metrics.length;

  const usefulTime = metrics.reduce((sum, p) => sum + p.burst, 0);

  return {
    segments, metrics, finishTime: time,
    switches, switchTime, usefulTime,
    avgTat: average("turnaround"),
    avgWait: average("waiting"),
    avgResponse: average("response"),
    efficiency: time ? usefulTime / time * 100 : 0
  };
}

function startSimulation() {
  stop();

  try {
    result = simulate(
      readProcesses(),
      Number($("quantum").value),
      Number($("overhead").value)
    );
    currentTime = 0;
    render();
  } catch (error) {
    alert(error.message);
  }
}

function stop() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function step() {
  if (!result) startSimulation();
  if (!result) return;

  if (currentTime < result.finishTime) currentTime++;
  render();

  if (currentTime >= result.finishTime) stop();
}

function play() {
  if (!result) startSimulation();
  if (!result) return;

  if (currentTime >= result.finishTime) currentTime = 0;
  if (timer !== null) return;

  timer = setInterval(step, Number($("speed")?.value || 500));
}

function resetView() {
  stop();
  result = null;
  currentTime = 0;

  $("time").textContent = "0 ms";
  $("state").textContent = "Idle";
  $("completed").textContent = `0 / ${processes.length}`;
  $("activity").textContent = "Ready to start";
  $("detail").textContent = "Press Run simulation or Step.";
  $("progress").style.width = "0%";
  $("progressText").textContent = "0%";
  $("gantt").innerHTML = "<p>Run the simulation to create the timeline.</p>";
  $("queue").textContent = "Queue is empty";

  ["avgTat", "avgWait", "avgResponse", "efficiency",
   "switches", "switchTime"].forEach(id => $(id).textContent = "—");

  $("results").innerHTML =
    '<tr><td colspan="8">Run the simulation first.</td></tr>';
}

function render() {
  if (!result) return;

  const t = currentTime;
  const finished = t >= result.finishTime;
  const current = result.segments.find(s => s.start <= t && t < s.end);
  const done = result.metrics.filter(p => p.completion <= t).length;

  $("time").textContent = `${t} ms`;
  $("completed").textContent = `${done} / ${result.metrics.length}`;

  const percent = result.finishTime
    ? Math.min(100, t / result.finishTime * 100) : 100;

  $("progress").style.width = `${percent}%`;
  $("progressText").textContent = `${Math.round(percent)}%`;

  if (!current) {
    $("state").textContent = finished ? "Complete" : "Idle";
    $("activity").textContent = finished ? "Simulation complete" : "CPU is idle";
    $("detail").textContent = finished
      ? `All processes completed at ${result.finishTime} ms.`
      : "Waiting for the next process.";
  } else if (current.type === "process") {
    $("state").textContent = "Running";
    $("activity").textContent = `${current.pid} is running`;
    $("detail").textContent =
      `Execution interval: ${current.start}–${current.end} ms.`;
  } else if (current.type === "switch") {
    $("state").textContent = "Switching";
    $("activity").textContent = "Context switch";
    $("detail").textContent =
      `Switching overhead: ${current.duration} ms.`;
  } else {
    $("state").textContent = "Idle";
    $("activity").textContent = "CPU is idle";
    $("detail").textContent =
      `Idle interval: ${current.start}–${current.end} ms.`;
  }

  renderGantt();
  renderQueue();
  renderMetrics();
}

function renderGantt() {
  const visible = result.segments.filter(s =>
    s.start < currentTime ||
    (currentTime === result.finishTime && s.end <= currentTime)
  );

  if (!visible.length) {
    $("gantt").innerHTML = "<p>Timeline begins when the CPU starts executing.</p>";
    return;
  }

  $("gantt").innerHTML = visible.map(s => {
    const label = s.type === "process" ? s.pid :
      s.type === "switch" ? "CS" : "IDLE";

    const color = s.type === "process" ? colors[s.index % colors.length] : "";
    const cls = s.type === "process" ? "" : s.type;

    return `<div class="segment ${cls}"
      style="${color ? `background:${color};` : ""}"
      title="${label}: ${s.start}–${s.end} ms">
      <span>${label}</span>
      <small>${s.start}–${s.end} ms</small>
    </div>`;
  }).join("");
}

function renderQueue() {
  const t = currentTime;
  const current = result.segments.find(s => s.start <= t && t < s.end);
  const running = current && current.type === "process" ? current.pid : null;
  const completed = result.metrics
    .filter(p => p.completion <= t).map(p => p.id);

  // Show arrived, unfinished processes that are not currently using the CPU.
  const waiting = result.metrics
    .filter(p => p.arrival <= t && p.completion > t && p.id !== running)
    .sort((a, b) => a.arrival - b.arrival || a.index - b.index);

  $("queue").innerHTML = waiting.length
    ? waiting.map(p => `<span class="chip">${p.id}</span>`).join("")
    : "No waiting processes";
}

function renderMetrics() {
  const allDone = currentTime >= result.finishTime;
  const visible = result.metrics.filter(p => allDone || p.completion <= currentTime);

  const avg = key => visible.length
    ? (visible.reduce((sum, p) => sum + p[key], 0) / visible.length).toFixed(2)
    : "—";

  $("avgTat").textContent = allDone ? avg("turnaround") : "—";
  $("avgWait").textContent = allDone ? avg("waiting") : "—";
  $("avgResponse").textContent = allDone ? avg("response") : "—";
  $("switches").textContent = allDone ? result.switches : "—";
  $("switchTime").textContent = allDone ? `${result.switchTime} ms` : "—";
  $("efficiency").textContent = allDone ? `${result.efficiency.toFixed(1)}%` : "—";

  $("results").innerHTML = result.metrics.map(p => {
    const done = allDone || p.completion <= currentTime;
    return `<tr>
      <td><b>${p.id}</b></td><td>${p.arrival}</td><td>${p.burst}</td>
      <td>${done ? p.firstStart : "—"}</td>
      <td>${done ? p.completion : "—"}</td>
      <td>${done ? p.turnaround : "—"}</td>
      <td>${done ? p.waiting : "—"}</td>
      <td>${done ? p.response : "—"}</td>
    </tr>`;
  }).join("");
}

function compare() {
  try {
    const data = readProcesses();
    const overhead = Number($("overhead").value);
    const rows = [2, 3, 4].map(q => ({
      q, s: simulate(data, q, overhead)
    }));

    $("comparison").innerHTML = rows.map(({q, s}) => `
      <tr>
        <td>${q} ms</td>
        <td>${s.avgTat.toFixed(2)}</td>
        <td>${s.avgWait.toFixed(2)}</td>
        <td>${s.avgResponse.toFixed(2)}</td>
        <td>${s.switches}</td>
        <td>${s.switchTime} ms</td>
        <td>${s.efficiency.toFixed(1)}%</td>
      </tr>
    `).join("");
  } catch (error) {
    alert(error.message);
  }
}

function exportCSV() {
  if (!result || currentTime < result.finishTime) {
    alert("Finish the simulation before exporting results.");
    return;
  }

  const rows = [
    ["Process", "Arrival", "Burst", "First start", "Completion",
     "Turnaround", "Waiting", "Response"],
    ...result.metrics.map(p => [
      p.id, p.arrival, p.burst, p.firstStart, p.completion,
      p.turnaround, p.waiting, p.response
    ])
  ];

  const csv = rows.map(row => row.join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], {type: "text/csv"}));
  const a = document.createElement("a");
  a.href = url;
  a.download = "round-robin-results.csv";
  a.click();
  URL.revokeObjectURL(url);
}

$("preset").addEventListener("change", loadPreset);
$("run").addEventListener("click", startSimulation);
$("play").addEventListener("click", play);
$("pause").addEventListener("click", stop);
$("step").addEventListener("click", () => {
  stop();
  step();
});
$("reset").addEventListener("click", () => {
  if (result) startSimulation();
  else resetView();
});
$("compare").addEventListener("click", compare);
$("csv").addEventListener("click", exportCSV);

loadPreset();
