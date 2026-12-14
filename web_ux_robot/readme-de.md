<a name="top"></a>

# UX Robot

<p align="center"><b>Der Mensch führt. Die KI assistiert.</b><br>Assistive Robotik-Plattform für den xArm Lite 6 auf Basis von ROS 2 Jazzy.</p>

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
  <a href="readme-en.html">🇬🇧 <b>Read in English</b></a> &nbsp;·&nbsp;
  <a href="project_docs.html">📚 <b>Projekt-Doku</b></a> &nbsp;·&nbsp;
  <a href="operate_manual.html">📘 <b>Handbuch</b></a> &nbsp;·&nbsp;
  <a href="operate_setup_guide.html">🛠️ <b>Setup-Guide</b></a> &nbsp;·&nbsp;
  <a href="poster/poster_a2.pdf">🖼️ <b>Poster (A2)</b></a> &nbsp;·&nbsp;
  🗺️ <b>TODOs</b>
</p>

> [!TIP]
> **📘 Handbuch:** [`docs/operate_manual.html`](operate_manual.html) – Architektur, Sicherheitskette, Ports, Server/Client-Steuerung, VLA-M-Chat.
> [Öffentliches Handbuch ansehen](https://lu4k87.github.io/web_ux_robot/operate_manual.html) · lokal über das Symbol **Projekt-Doku** (Ebenen-Symbol) im Fuß des Start-Popups des UX | Nexus Launcher (früher „Nexus Webapp“) → *Handbuch*; direkt: `http://localhost:8080/manuals/operate_manual.html`.
> **🛠️ Setup-Guide (DE/EN):** [`docs/operate_setup_guide.html`](operate_setup_guide.html) – Inbetriebnahme Schritt für Schritt, für einen vorinstallierten PC oder ab nacktem Ubuntu 24.04 (verlinkt in der Projekt-Doku, Footer-Knopf **Projekt-Doku** des UX | Nexus Launcher).

Eine Forschungs- und Evaluationsplattform für die **multimodale Teleoperation** des UFactory xArm Lite 6. Blicksteuerung, Sprache, Gamepad, VR und Web-UIs – kombiniert mit assistiver Automatisierung – senken die Einstiegshürden der Robotersteuerung. Grundlage ist das *Shared-Control*-Prinzip (Industrie 5.0): Der Mensch bleibt im Regelkreis, das System plant kollisionsfreie Bewegungen im Hintergrund. Das System schlägt vor, der Mensch entscheidet (Human-in-the-Loop). Im Zentrum steht ein live mitlaufender **Digital Twin**: Jede Bewegung ist in 3D zu sehen, bevor der echte Arm fährt.

<p align="center">
  <img src="imgs/robotsystem.jpg" width="90%" alt="xArm Lite 6 Arbeitsplatz im Einsatz">
</p>

> [!IMPORTANT]
> Dies ist ein **Erweiterungs-Workspace** auf Basis des offiziellen [xarm_ros2-Repositorys (Branch `jazzy`)](https://github.com/xArm-Developer/xarm_ros2/tree/jazzy) von UFactory. Dessen Struktur und Systemabhängigkeiten sind die zwingende Grundlage.

## ✨ Highlights

| | Funktion | Details |
|---|---|---|
| 🎮 | **Teleoperation** – Gamepad über MoveIt Servo mit vorausschauendem Kollisionsschutz; Remote Control vom Laptop im Heimnetz (Control-Lock, Freigabe am Roboter-PC); Leap Motion 2: der TCP folgt der kneifenden Hand, oder – im freien Modus – die Hand ist ein Zeiger im 3D-Viewport (je Nutzer kalibrierbar) | [Modi & Gamepad](de/teleoperation.html) · [Leap Motion 2](de/teleoperation.html#33-funktion-leap-motion-2-handsteuerung) · [Remote Control](de/running.html#75-remote-control-server-client-kommunikation) |
| 🥽 | **VR (Meta Quest 3)** – 6-DoF-Teleoperation per WebXR, UX \| Control Interface in der Brille, VR-Spiegel am PC | [VR-Teleoperation](de/vr_quest3.html) |
| 👁️ | **3D-Vision & Greifen** – ZED Mini + YOLOv8-3D-Boxen, MoveIt-Kollisionsobjekte, OctoMap, kollisionsfreier 3-Phasen-Griff, virtuelle Objekte für Tests ohne Kamera | [Vision & Greifen](de/vision_grasping.html) |
| 🗣️ | **Sprache & Blick** – Whisper-Sprachbefehle (DE/EN), Tobii-Pro-Glasses-3-Blick-UI und Greifen per Verweildauer | [Sprache & Blick](de/voice_gaze.html) |
| 🧊 | **Digital Twin** – live mitlaufendes 3D-Modell von Arm und Arbeitszelle im Browser (three.js + URDF, `/joint_states`); im Digital Twin planen mit TCP-Gizmo und Ghost-Vorschau, dann bestätigen; erkannte und virtuelle Objekte, Schutzzonen, Szenen; Neues gefahrlos im Modus (Robot | Digital Twin) mit Physics-Sandbox testen; derselbe Digital Twin in VR und in bis zu 4 virtuellen Kameras; Isaac Sim als optionaler Schatten-Digital-Twin | [Konzept: Digital Twin](de/concept.html#-digital-twin-erst-virtuell-dann-real) · [UX \| Control Interface](de/robot_control_ui.html) |
| 🖥️ | **UX \| Control Interface** (Port 8081) – WebGL-Digital-Twin, Jogging, MoveIt-Planung mit Ghost-Vorschau und TCP-Gizmo, Physics-Sandbox (Roboter-Simulation), Bewegungsabfolgen, andockbares HUD, Bereichsleiste je Arbeitsschritt (Bewegen / Jogging, Teach Robot, Vision, Assistant (VLA-M), Remote Teleop) mit Schritt-für-Schritt-Guides und Settings, Kamerakacheln und virtuelle Kameras (eigene Blickwinkel auf den Digital Twin) im Viewport, Befehlspalette (Strg+K), Diagnostics (Log) als Schublade; alle Web-UIs auf Deutsch oder Englisch (Wechsel live unten in der Theme-Liste, Alt+T) | [UX \| Control Interface](de/robot_control_ui.html) |
| 🚀 | **UX \| Nexus Launcher** (Port 8080) – Ein-Klick-Launcher mit Setups für Roboter-Simulation und echte Roboter-Hardware, Launch-Baum- und Config-Einsicht, Vorabprüfung vor EXECUTE, Bereitschafts-Checks je Schritt, Log je Start, Neustart eines Laufs, Config-Sicherungen, Setup-Info-Karte (Netzwerk, IPs, Ports, PDF-Export), UX \| Compact Interface für ein Zusatz-Touch-Display | [System starten](de/running.html) |
| 🤖 | **VLA-M-Chat – Agentic ROS** *(in Arbeit)* – Anweisung in Alltagssprache → KI-Agent (Ollama lokal, Claude oder Gemini Robotics-ER in der Cloud) plant Pick & Place mit der Szene → Ausführung, Greifprüfung, Neuplanung; Diktat per Mikrofon, Ein-Klick *Grasp* / *Place here* im Objektmenü, Auto-Palettieren (Skill `palletize`), *Record demo* fürs Training; geplant LeRobot (SmolVLA / π0.5) und Reinforcement Learning in der Simulation | [VLA-M](de/vla.html) |
| 📊 | **UX \| Monitoring** (Port 8083) – Systemlast, ROS-2-Graph mit Live-Raten, Roboter-Nutzung, VLA-M-Aufträge mit Modellvergleich (Erfolgsquote, Zeit bis Plan, Korrekturen), Sessions und Auswertung von Nutzerstudien; **Isaac Sim** als Schatten-Digital-Twin | [Monitoring](de/monitoring.html) · [Isaac Sim](de/isaac_sim.html) |

<p align="center">
  <img src="img/robot_control_ui.png" width="49%" alt="UX | Control Interface">
  <img src="img/nexus_run_dev_setup.png" width="49%" alt="UX | Nexus Launcher – RUN DEV SETUP">
</p>

<p align="center">
  <img src="img/vla_agent.png" width="32%" alt="VLA-M-Chat mit geplanter Pick-and-Place-Aufgabe">
  <img src="img/touch_panel.png" width="32%" alt="UX | Compact Interface – Ansicht Move">
  <img src="img/monitoring_dashboard.png" width="32%" alt="UX | Monitoring – Übersicht">
</p>

*Oben: **UX | Control Interface** (früher „Robot Control UI“) (Bereich Bewegen / Jogging: Header mit E-STOP, Bereichs-Leiste, Digital-Twin-Viewport, kartesisches Jogging) und **UX | Nexus Launcher** (Start-Popup RUN DEV SETUP, Robot | Digital Twin). Unten: **VLA-M** mit einem Plan aus vier Schritten, der auf *Execute* wartet, **UX | Compact Interface** (früher „Touch Panel“) (Ansicht Move) und **UX | Monitoring** (früher „Monitoring Dashboard“) (Übersicht). Alles im Modus (Robot | Digital Twin) – weitere Screenshots direkt bei jeder Funktion in `docs/de/`.*

## 🧱 Gebaut auf

| Schicht | Software |
|---|---|
| Oberflächen | three.js · Rapier · urdf-loader · WebXR · SortableJS · Flask · SQLite · GTK/WebKit · PyQt5 · pygame |
| KI & Sprache | Ollama (Qwen 3.8) · Claude API · Gemini API · whisper.cpp · LeRobot |
| Wahrnehmung | ZED SDK 5.6 · CUDA 13 · PyTorch · YOLOv8 · OpenCV · OctoMap · web_video_server |
| Bewegung | MoveIt 2 · MoveIt Servo · OMPL · xarm_ros2 · ros2_control · joy · Nav2 · RViz 2 |
| Basis | Ubuntu 24.04 · ROS 2 Jazzy · Cyclone DDS · rosbridge · roslibjs · rosbag2 · tf2 |
| Werkzeuge | colcon · pytest · Headless Chrome · Blender · ffmpeg |

| Rolle | Hardware |
|---|---|
| Bedienung | Xbox Elite 2 · Meta Quest 3 · Leap Motion 2 · Touch-Display |
| Sensorik | ZED Mini · 2× Raspberry-Pi-Kamera · Tobii Pro Glasses 3 · Mikrofon |
| Workstation | Dell Precision 3660 · CPU Intel Core i9-12900K · GPU NVIDIA RTX A5000 · RAM 32 GB · VRAM 24 GB |
| Roboter | UFactory xArm Lite 6 · Vakuumgreifer |

## 🚀 Schnellstart (Simulation, ohne Hardware)

```bash
cd ~/mk_dev/dev_ws
source tools/ros_env.sh                  # ROS 2 Jazzy + ~/venv
colcon build --symlink-install
source install/setup.bash
./ros2_nexus/ros2_nexus_web_start.sh     # UX | Nexus Launcher auf http://localhost:8080
```

Im Popup **RUN DEV SETUP** den Modus **Robot | Digital Twin** wählen und **EXECUTE** drücken: simulierter Arm, MoveIt Servo + MoveGroup, RViz2 und das UX | Control Interface (`http://localhost:8081`) starten gemeinsam. Schritt für Schritt: [1.1 Schnellstart](de/running.html#11--5-minuten-quickstart-reine-simulation).

| UI / Dienst | Port | UI / Dienst | Port |
|---|---|---|---|
| UX \| Nexus Launcher (+ `/touch`, `/manuals/…`) | `8080` | UX \| Monitoring | `8083` |
| UX \| Control Interface | `8081` | rosbridge WS / WSS | `9090` / `9091` |
| Web Video Server | `8082` | VR WebXR (UX \| Control Interface über HTTPS) | `8443` |
| UX \| Cocktail Tablet (Szene *Bar – cocktail mixer*, Tablet im LAN) | `8086` | rosbridge lokal (nur `127.0.0.1`, volle Whitelist) | `9092` |

Alle Ports: [7.4 Netzwerk & Ports](de/running.html#74-netzwerk---port-architektur).

## 📚 Dokumentation

| Seite | Kapitel | Inhalt |
|---|---|---|
| [🔬 Konzept & Architektur](de/concept.html) | 1, 2, 4 | Motivation, Shared Control, Leitprinzipien, Interaktionskonzepte |
| [📦 Installation](de/installation.html) | 6 | Voraussetzungen, Hardware-Stückliste, Tobii- und ZED-Setup, Build |
| [🚀 System starten & betreiben](de/running.html) | 1.1, 7 | Schnellstart, UX \| Nexus Launcher, Ports, Remote Control, DDS-Tuning, FAQ |
| [🎮 Modi & Gamepad](de/teleoperation.html) | 3.1–3.3, 5 | Robot | Digital Twin vs. Robot | Hardware, Kollisionsschutz, Leap-Motion-2-Handsteuerung, Gamepad-Pipeline im Detail |
| [👁️ Vision & Greifen](de/vision_grasping.html) | 3.3 | ZED / IP-Kamera, YOLO 3D, MoveIt-Kollision, Greif-Executoren |
| [🗣️ Sprache & Blick](de/voice_gaze.html) | 3.4 | Whisper-Pipeline, Sprach-Intents, Tobii-Blick-UI und Greifroutine |
| [🥽 VR Quest 3](de/vr_quest3.html) | 3.5 | WebXR-Teleoperation, VR-HUD, Einrichtung und Fehlersuche |
| [🕶 MR-Brille (Magic Leap 2)](de/mr_magicleap2.html) | 3.5b | MR-Ansicht des echten Roboters, Ausrichten, Ebenen, nur E-STOP |
| [🖥️ UX \| Control Interface & Motion](de/robot_control_ui.html) | 3.6 | Web-UI-Funktionen, UX \| Compact Interface, Motion Handler, RViz-Overlays und -Marker |
| [🧊 Isaac Sim](de/isaac_sim.html) | 3.7 | Digital Twin im Shadow Mode |
| [🤖 VLA-M-Chat](de/vla.html) | 4.3 | KI-Agent (Agentic ROS): Plan → Prüfung → Ausführung → Neuplanung, Sicherheit, Roadmap |
| [📊 Monitoring](de/monitoring.html) | 8 | UX \| Monitoring: System, Nutzung und Evaluierung |
| [🗂️ Repository-Struktur](de/repository_structure.html) | 9 | Kommentierter Verzeichnisbaum |
| [🗄️ Archiv](de/archive.html) | 10 | Verworfene Konzepte und warum |

## 🗂️ Repository auf einen Blick

| Pfad | Inhalt |
|---|---|
| `src/` | ROS-2-Pakete in sieben Ordnern: `robots/`, `control/` (Motion, Sicherheit, VLA, Blackbox- und Demo-Recorder), `input_devices/` (Teleoperation, Blick, Sprache), `web_ui/`, `vision/`, `scene/` und `third_party/` (eingebundenes `xarm_ros2`, `zed-ros2-*`, `ros2_whisper`) |
| `ros2_nexus/` | UX \| Nexus Launcher (Flask, kein ROS-Paket) und `launcher_config.json` |
| `touch_panel/` | UX \| Compact Interface für ein Zusatz-Touch-Display (von der UX \| Nexus Launcher unter `/touch` ausgeliefert) |
| `docs/` | Diese Dokumentation (DE / EN) mit ihren Screenshots |
| `docs/{project,present,operate,develop}_*.html` · `poster/` | Projektseiten mit Bereichs-Präfix (present_ · operate_ · develop_): Doku-Hub, Projektvorstellung, Steuerwege & Sicherheitskette, Funktionsatlas, Setup-Guide, Bedienhandbuch, Arbeitsweise (HTML) · A2-Projektposter (HTML/PDF) |
| `config/` · `tools/` · `ui_shared/` | Zentrale Netzwerk-Adressen (`network.yaml`) · Prüfungen und Hilfsskripte (`ui_new_code_checker.py`, `grasp_e2e.py`, `vla_eval.py`, `check_ws.py`, `check_ports.py`, `make_diagrams.py`, Git-Hook `pre-commit`, `firewall_setup.sh`) · gemeinsame UI-Tokens |
| `_imgs/` · `sounds/` · `isaacsim/` | Bilder und Icons · UI-Sounds und Sprachansagen · NVIDIA-Isaac-Sim-Checkout mit `start_isaac_sim.sh` (lokal je PC, nicht in Git) |
| `video/` · `references/` | Präsentationsvideos (Vorlagen, Quellen) · externe Quellen: Datenblätter, Handbücher, Paper (Index `references/README.md`) |

## 📈 Stand

- **Einsatzbereit:** Teleoperation per Gamepad, VR und Web, MoveIt-Planung mit Vorschau, 3D-Vision und Greifen (ZED Mini), Sprachbefehle und Blicksteuerung, UX | Nexus Launcher, Remote Control im Heimnetz, Blackbox-Recorder (letzte 60 s als rosbag2 bei E-STOP/Kollision).
- **In Arbeit:** VLA-M-Chat (KI-Agent, in der Roboter-Simulation mit der Physics-Sandbox getestet; Demos werden aufgenommen, Modelltraining geplant), Physics-Sandbox.
- **Offene Entscheidungen:** TODOS.md.

## ⚖️ Lizenz

Der Projekt-Code ist derzeit privat. Die Veröffentlichung der eigenen Pakete, des UX | Nexus Launcher, des UX | Compact Interface und der Werkzeuge unter der Apache License 2.0 ist geplant. Fremdcode (`xarm_ros2`, `zed-ros2-*`, `ros2_whisper`, `web_video_server`, Bibliotheken unter `lib/` und `vendor/`) behält seine eigene Lizenz.
