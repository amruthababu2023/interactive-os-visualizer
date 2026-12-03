# Round Robin CPU Scheduling Visualizer

An interactive Round Robin CPU Scheduling Visualizer that demonstrates how processes are executed using a fixed time quantum, both with and without context-switching overhead. It helps students understand how the CPU shares time between processes and how overhead affects overall performance.

## Features

- **Round Robin simulation**: Processes run in a circular queue, each for at most one time quantum.
- **Context-switching overhead**: Compare scheduling with and without the cost of switching between processes.
- **Gantt chart visualization**: See exactly which process runs at each moment.
- **Process execution timeline**: Follow each process step by step as it executes.
- **Performance metrics**: Calculates waiting time and turnaround time for every process, plus the averages.
- **Performance comparison**: Compare results with and without context-switching overhead.

## How It Works

1. Enter the processes with their arrival time and burst time.
2. Set the time quantum (and the context-switch time if needed).
3. Run the simulation.
4. View the Gantt chart, execution timeline, metrics, and comparison.

**Formulas used**

- Turnaround Time = Completion Time − Arrival Time
- Waiting Time = Turnaround Time − Burst Time

## Screenshots


### Round Robin Execution
![Round](round.png)

### Simulation Run
![Run](run.png)

### Performance Metrics
![Performance](perf.png)

### Comparison
![Comparison](compare.png)

## Technologies Used

| Technology | Purpose |
|------------|---------|
| HTML | Structure of the application |
| CSS | Styling and layout |
| JavaScript | Scheduling logic, simulation, and visualization |

## Project Structure

```
├── index.html    # Main page
├── style.css     # Styling
├── script.js     # Scheduling logic and visualization
├── run.png       # Screenshot
├── round.png     # Screenshot
├── perf.png      # Screenshot
└── compare.png   # Screenshot
```

## How to Run

1. Clone or download this repository.
2. Open `index.html` in any web browser.

No installation or dependencies are needed.

## Author

**Amrutha Babu**
