<a name="top"></a>

# UX Robot

<p align="center"><b>The human leads. The AI assists.</b><br>Assistive robotics platform for the xArm Lite 6, built on ROS 2 Jazzy.</p>

<p align="center">
  <img src="https://img.shields.io/badge/ROS_2-Jazzy-34a853?style=for-the-badge&logo=ros" alt="ROS 2 Jazzy">
  &nbsp;&nbsp;&nbsp;
  <img src="https://img.shields.io/badge/Ubuntu-24.04-E95420?style=for-the-badge&logo=ubuntu" alt="Ubuntu 24.04">
  &nbsp;&nbsp;&nbsp;
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python" alt="Python 3.12">
  &nbsp;&nbsp;&nbsp;
  <img src="https://img.shields.io/badge/MoveIt-2-00529B?style=for-the-badge" alt="MoveIt 2">
</p>

<p align="center">
  <a href="readme-de.html">🇩🇪 <b>Auf Deutsch lesen</b></a> &nbsp;·&nbsp;
  <a href="project_docs.html">📚 <b>Project docs</b></a> &nbsp;·&nbsp;
  <a href="operate_manual.html">📘 <b>Manual</b></a> &nbsp;·&nbsp;
  <a href="operate_setup_guide.html">🛠️ <b>Setup guide</b></a> &nbsp;·&nbsp;
  <a href="poster/poster_a2.pdf">🖼️ <b>Poster (A2)</b></a> &nbsp;·&nbsp;
  🗺️ <b>TODOs</b>
</p>

> [!TIP]
> **📘 Manual (German):** [`docs/operate_manual.html`](operate_manual.html) – system map, safety chain, ports, server/client control, VLA-M chat.
> [View the public manual](https://lu4k87.github.io/web_ux_robot/operate_manual.html) · locally via the **Project docs** icon (layer symbol) in the footer of the start popup of the UX | Nexus Launcher (formerly Nexus Webapp) → *Manual*; directly: `http://localhost:8080/manuals/operate_manual.html`.
> **🛠️ Setup guide (DE/EN):** [`docs/operate_setup_guide.html`](operate_setup_guide.html) – commissioning step by step, for a pre-installed PC or from bare Ubuntu 24.04 (linked from the project docs, UX | Nexus Launcher footer button **Project docs**).

A research and evaluation platform for **multimodal teleoperation** of the UFactory xArm Lite 6. Gaze control, voice commands, gamepad, VR and web UIs – combined with assistive automation – lower the barrier to robot control. The platform follows the *shared control* paradigm (Industry 5.0): the human stays in the loop while the system plans collision-free motion in the background. The system proposes, the human decides (human-in-the-loop). At its centre is a live **Digital Twin**: every motion is shown in 3D before the real arm moves.

<p align="center">
  <img src="imgs/robotsystem.jpg" width="90%" alt="xArm Lite 6 workspace in action">
</p>

> [!IMPORTANT]
> This is an **extension workspace** on top of the official [xarm_ros2 repository (branch `jazzy`)](https://github.com/xArm-Developer/xarm_ros2/tree/jazzy) by UFactory. Its structure and system dependencies are the mandatory baseline.

## ✨ Highlights

| | Feature | Details |
|---|---|---|
| 🎮 | **Teleoperation** – gamepad via MoveIt Servo with a predictive collision guard; remote control from a laptop in the home network (control lock, approval on the robot PC); Leap Motion 2: the TCP follows the pinched hand, or – in free mode – the hand is a pointer in the 3D view (can be calibrated per user) | [Modes & gamepad](en/teleoperation.html) · [Leap Motion 2](en/teleoperation.html#33-feature-leap-motion-2-hand-control) · [Remote control](en/running.html#75-remote-control-server-client-communication) |
| 🥽 | **VR (Meta Quest 3)** – 6-DoF WebXR teleoperation, UX \| Control Interface inside the headset, VR mirror on the PC | [VR teleoperation](en/vr_quest3.html) |
| 👁️ | **3D vision & grasping** – ZED Mini + YOLOv8 3D boxes, MoveIt collision objects, OctoMap, collision-free 3-phase grasp, virtual objects for tests without a camera | [Vision & grasping](en/vision_grasping.html) |
| 🗣️ | **Voice & gaze** – Whisper voice commands (EN/DE), Tobii Pro Glasses 3 gaze UI and dwell-time grasping | [Voice & gaze](en/voice_gaze.html) |
| 🧊 | **Digital Twin** – live 3D model of the arm and workcell in the browser (three.js + URDF, `/joint_states`); plan in the Digital Twin with TCP gizmo and ghost preview, then confirm; detected and virtual objects, safety zones, scenes; test new functions risk-free in Robot | Digital Twin mode with the Physics-Sandbox; same Digital Twin in VR and in up to 4 virtual cameras; Isaac Sim as optional shadow Digital Twin | [Concept: Digital Twin](en/concept.html#-digital-twin-first-virtual-then-real) · [UX \| Control Interface](en/robot_control_ui.html) |
| 🖥️ | **UX \| Control Interface** (port 8081) – WebGL Digital Twin, jogging, MoveIt planning with ghost preview and TCP gizmo, Physics-Sandbox (robot simulation), motion sequences, dockable HUD, area bar per work step (Move / Jog, Teach Robot, Vision, Assistant (VLA-M), Remote Teleop) with step-by-step guides and settings, camera tiles and virtual cameras (own views of the Digital Twin) in the viewport, command palette (Ctrl+K), Diagnostics drawer (log); all web UIs in German or English (live switch at the bottom of the theme list, Alt+T) | [UX \| Control Interface](en/robot_control_ui.html) |
| 🚀 | **UX \| Nexus Launcher** (port 8080) – one-click launcher with setups for robot simulation and real robot hardware, launch-tree and config inspection, preflight check before EXECUTE, readiness checks per step, log per start, run restart, config backups, setup info card (network, IPs, ports, PDF export), UX \| Compact Interface for an extra touch display | [Running the system](en/running.html) |
| 🤖 | **VLA-M chat – agentic ROS** *(in progress)* – instructions in plain language → AI agent (Ollama local, Claude or Gemini Robotics-ER in the cloud) plans pick & place with the scene → execute, grasp check, re-planning; dictation via microphone, one-click *Grasp* / *Place here* from the object menu, auto palletizing (skill `palletize`), *Record demo* for training; LeRobot (SmolVLA / π0.5) and reinforcement learning in simulation planned | [VLA-M](en/vla.html) |
| 📊 | **UX \| Monitoring** (port 8083) – system load, ROS 2 graph with live rates, robot usage, VLA-M tasks with model comparison (success rate, time to plan, corrections), sessions and evaluation of user studies; **Isaac Sim** as shadow Digital Twin | [Monitoring](en/monitoring.html) · [Isaac Sim](en/isaac_sim.html) |

<p align="center">
  <img src="img/robot_control_ui.png" width="49%" alt="UX | Control Interface">
  <img src="img/nexus_run_dev_setup.png" width="49%" alt="UX | Nexus Launcher – RUN DEV SETUP">
</p>

<p align="center">
  <img src="img/vla_agent.png" width="32%" alt="VLA-M chat with a planned pick-and-place task">
  <img src="img/touch_panel.png" width="32%" alt="UX | Compact Interface – view Move">
  <img src="img/monitoring_dashboard.png" width="32%" alt="UX | Monitoring – overview">
</p>

*Top: **UX | Control Interface** (formerly Robot Control UI) (area Move / Jog: header with E-STOP, area bar, Digital Twin viewport, Cartesian jogging) and **UX | Nexus Launcher** (start popup RUN DEV SETUP, Robot | Digital Twin). Bottom: **VLA-M** with a plan of four steps waiting for *Execute*, **UX | Compact Interface** (formerly Touch Panel) (view Move) and **UX | Monitoring** (formerly Monitoring Dashboard) (overview). All in Robot | Digital Twin mode – more screenshots next to each function in `docs/en/`.*

## 🧱 Built on

| Layer | Software |
|---|---|
| Interfaces | three.js · Rapier · urdf-loader · WebXR · SortableJS · Flask · SQLite · GTK/WebKit · PyQt5 · pygame |
| AI & voice | Ollama (Qwen 3.8) · Claude API · Gemini API · whisper.cpp · LeRobot |
| Perception | ZED SDK 5.6 · CUDA 13 · PyTorch · YOLOv8 · OpenCV · OctoMap · web_video_server |
| Motion | MoveIt 2 · MoveIt Servo · OMPL · xarm_ros2 · ros2_control · joy · Nav2 · RViz 2 |
| Foundation | Ubuntu 24.04 · ROS 2 Jazzy · Cyclone DDS · rosbridge · roslibjs · rosbag2 · tf2 |
| Tools | colcon · pytest · Headless Chrome · Blender · ffmpeg |

| Role | Hardware |
|---|---|
| Input | Xbox Elite 2 · Meta Quest 3 · Leap Motion 2 · touch display |
| Sensors | ZED Mini · 2× Raspberry Pi camera · Tobii Pro Glasses 3 · microphone |
| Workstation | Dell Precision 3660 · CPU Intel Core i9-12900K · GPU NVIDIA RTX A5000 · RAM 32 GB · VRAM 24 GB |
| Robot | UFactory xArm Lite 6 · vacuum gripper |

## 🚀 Quickstart (simulation, no hardware)

```bash
cd ~/mk_dev/dev_ws
source tools/ros_env.sh                  # ROS 2 Jazzy + ~/venv
colcon build --symlink-install
source install/setup.bash
./ros2_nexus/ros2_nexus_web_start.sh     # UX | Nexus Launcher on http://localhost:8080
```

In the **RUN DEV SETUP** popup choose **Robot | Digital Twin** and press **EXECUTE**: simulated arm, MoveIt Servo + MoveGroup, RViz2 and the UX | Control Interface (`http://localhost:8081`) start together. Step-by-step guide: [1.1 Quickstart](en/running.html#11--5-minute-quickstart-pure-simulation).

| UI / service | Port | UI / service | Port |
|---|---|---|---|
| UX \| Nexus Launcher (+ `/touch`, `/manuals/…`) | `8080` | UX \| Monitoring | `8083` |
| UX \| Control Interface | `8081` | rosbridge WS / WSS | `9090` / `9091` |
| Web Video Server | `8082` | VR WebXR (UX \| Control Interface via HTTPS) | `8443` |
| UX \| Cocktail Tablet (scene *Bar – cocktail mixer*, tablet in the LAN) | `8086` | rosbridge local (only `127.0.0.1`, full whitelist) | `9092` |

All ports: [7.4 Network & ports](en/running.html#74-network--port-architecture).

## 📚 Documentation

| Page | Chapter | Content |
|---|---|---|
| [🔬 Concept & architecture](en/concept.html) | 1, 2, 4 | Motivation, shared control, guiding principles, interaction concepts |
| [📦 Installation](en/installation.html) | 6 | Requirements, hardware BOM, Tobii and ZED setup, build |
| [🚀 Running the system](en/running.html) | 1.1, 7 | Quickstart, UX \| Nexus Launcher, ports, remote control, DDS tuning, FAQ |
| [🎮 Modes & gamepad](en/teleoperation.html) | 3.1–3.3, 5 | Robot | Digital Twin vs. Robot | Hardware, collision guard, Leap Motion 2 hand control, gamepad pipeline in depth |
| [👁️ Vision & grasping](en/vision_grasping.html) | 3.3 | ZED / IP camera, YOLO 3D, MoveIt collision, grasp executors |
| [🗣️ Voice & gaze](en/voice_gaze.html) | 3.4 | Whisper pipeline, voice intents, Tobii gaze UI and grasp routine |
| [🥽 VR Quest 3](en/vr_quest3.html) | 3.5 | WebXR teleoperation, VR HUD, setup and troubleshooting |
| [🕶 MR Headset (Magic Leap 2)](en/mr_magicleap2.html) | 3.5b | MR view of the real robot, alignment, layers, E-STOP only |
| [🖥️ UX \| Control Interface & motion](en/robot_control_ui.html) | 3.6 | Web UI features, UX \| Compact Interface, motion handler, RViz overlays and markers |
| [🧊 Isaac Sim](en/isaac_sim.html) | 3.7 | Shadow-mode Digital Twin |
| [🤖 VLA-M chat](en/vla.html) | 4.3 | AI agent (agentic ROS): plan → check → execute → recover, safety, roadmap |
| [📊 Monitoring](en/monitoring.html) | 8 | UX \| Monitoring: system, usage and evaluation |
| [🗂️ Repository structure](en/repository_structure.html) | 9 | Annotated file tree |
| [🗄️ Archive](en/archive.html) | 10 | Deprecated concepts and why |

## 🗂️ Repository at a glance

| Path | Content |
|---|---|
| `src/` | ROS 2 packages in seven folders: `robots/`, `control/` (motion, safety, VLA, blackbox and demo recorder), `input_devices/` (teleoperation, gaze, voice), `web_ui/`, `vision/`, `scene/` and `third_party/` (vendored `xarm_ros2`, `zed-ros2-*`, `ros2_whisper`) |
| `ros2_nexus/` | UX \| Nexus Launcher (Flask, not a ROS package) and `launcher_config.json` |
| `touch_panel/` | UX \| Compact Interface for an additional touch display (served by the UX \| Nexus Launcher at `/touch`) |
| `docs/` | This documentation (EN / DE) and its screenshots |
| `docs/{project,present,operate,develop}_*.html` · `poster/` | Project pages with area prefix (present_ · operate_ · develop_): docs hub, presentation, control modes & safety chain, function atlas, setup guide, operator manual, workflow (HTML) · A2 project poster (HTML/PDF) |
| `config/` · `tools/` · `ui_shared/` | Central network addresses (`network.yaml`) · checks and helpers (`ui_new_code_checker.py`, `grasp_e2e.py`, `vla_eval.py`, `check_ws.py`, `check_ports.py`, `make_diagrams.py`, `pre-commit` hook, `firewall_setup.sh`) · shared UI tokens |
| `_imgs/` · `sounds/` · `isaacsim/` | Images and icons · UI sounds and voice prompts · NVIDIA Isaac Sim checkout with `start_isaac_sim.sh` (local per PC, not in Git) |
| `video/` · `references/` | Presentation videos (templates, sources) · external sources: datasheets, manuals, papers (index `references/README.md`) |

## 📈 Status

- **Ready:** gamepad, VR and web teleoperation, MoveIt planning with preview, 3D vision and grasping (ZED Mini), voice and gaze control, UX | Nexus Launcher, remote control in the home network, blackbox recorder (last 60 s as rosbag2 on E-STOP/collision).
- **In progress:** VLA-M chat (AI agent, tested in the robot simulation with the Physics-Sandbox; demos are recorded, model training planned), Physics-Sandbox.
- **Open decisions:** TODOS.md (German).

## ⚖️ License

The project code is currently private. Publication of the own packages, UX | Nexus Launcher, UX | Compact Interface and tools under the Apache License 2.0 is planned. Vendored code (`xarm_ros2`, `zed-ros2-*`, `ros2_whisper`, `web_video_server`, libraries under `lib/` and `vendor/`) keeps its own license.
