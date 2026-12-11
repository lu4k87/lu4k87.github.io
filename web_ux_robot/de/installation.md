<a name="top"></a>

# 📦 Installation & Voraussetzungen

[🏠 Übersicht](../readme-de.html) · [🇬🇧 English](../en/installation.html) · Kapitel 6

**Inhalt:** [6. 📦 Abhängigkeiten & Voraussetzungen](#6--abhängigkeiten--voraussetzungen)

> [!TIP]
> **Neuer Arbeitsplatz?** Der [Setup-Guide](../operate_setup_guide.html) (DE/EN, verlinkt in der Projekt-Doku – Footer-Knopf **Projekt-Doku** des UX | Nexus Launcher, früher „Nexus Webapp“) führt als Checkliste durch alle Schritte – Hardware, Ubuntu, ROS 2, Workspace, Netzwerk, Abnahme – wahlweise für einen vorinstallierten PC.

---

## 6. 📦 Abhängigkeiten & Voraussetzungen

<br>

### Systemanforderungen

<details>
<summary><b>🔽 Tabelle anzeigen</b> · 11 Komponenten · OS · ROS 2 · MoveIt 2 · Python · ZED SDK · CUDA</summary>

| Komponente | Version / Details |
|------------|-----------------|
| **Betriebssystem** | *Ubuntu 24.04 LTS (Noble)* |
| **ROS 2** | *Jazzy Jalisco (LTS), RMW `rmw_cyclonedds_cpp`* |
| **MoveIt 2** | *v2.12 (apt `ros-jazzy-moveit`)* |
| **Python** | *v3.12, Pakete in `~/venv` (`tools/venv_requirements.txt`)* |
| **OpenCV** | *v4.11 (`opencv-python` < 4.12 in `~/venv`)* |
| **YOLO / Ultralytics** | *v8.4* |
| **ZED SDK** | *v5.6 `cu13` für Ubuntu 24 (offizieller Stereolabs-Installer)* |
| **CUDA** | *13 (`cuda-toolkit-13-5`, NVIDIA-Paketquelle)* |
| **Pygame** | *v2.6.1* |
| **Build-System** | *`colcon`* |
| **Compiler** | *GCC 13 (C++17)* |

</details>

<br>

### ⚠️ Kritische Systemkonfigurationen (Troubleshooting)

> [!WARNING]
> **1. `.bashrc` Konfiguration (CUDA & Kompatibilität mit dem UX | Nexus Launcher)**
> Wenn du die ZED Kamera (CUDA) über den UX | Nexus Launcher startest, öffnet das Backend die Terminals als *non-interactive shell*. Das bedeutet, Ubuntu bricht das Laden der `~/.bashrc` extrem früh ab. Um zu verhindern, dass die ZED auf die CPU zurückfällt (massives Ruckeln!), **müssen** alle CUDA- und ROS-Pfade **ganz oben** in der `~/.bashrc` stehen (noch vor dem `case $- in *i*) ;; *) return;; esac` Block!). Beispiel für den korrekten Header der `.bashrc`:
> ```bash
> source ~/mk_dev/dev_ws/tools/ros_env.sh # ROS 2 Jazzy + ~/venv
> source ~/mk_dev/dev_ws/install/setup.bash
> export RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
> export PATH=/usr/local/cuda/bin${PATH:+:${PATH}}
> export LD_LIBRARY_PATH=/usr/local/cuda/lib64${LD_LIBRARY_PATH:+:${LD_LIBRARY_PATH}}
> export ROS_LOCALHOST_ONLY=0 # Set to 0 for distributed network, 1 for local only
> ```
>
> **2. Display Server: X11 vs. Wayland (RViz2 Performance)**
> Ubuntu 24.04 nutzt standardmäßig Wayland. In Kombination mit NVIDIA-Karten und RViz2 führt Wayland oft zu katastrophalen Frameraten und stark stotternden 3D-Punktwolken. 
> Prüfe dein System im Terminal: `echo $XDG_SESSION_TYPE`
> Wenn die Ausgabe `wayland` lautet, logge dich aus (Logout), klicke unten rechts auf das Zahnrad-Symbol und wähle **Ubuntu on Xorg (X11)**, bevor du dich wieder einloggst.
> **Um dies dauerhaft einzustellen:** Bearbeite `sudo nano /etc/gdm3/custom.conf`, entferne das `#` vor `WaylandEnable=false` im Bereich `[daemon]` und starte den PC neu.

<br>

### Basis-System (Grundvoraussetzung)

Die absolute Grundvoraussetzung für diesen Workspace ist das offizielle UFactory ROS 2 Paket. Da dieses Repository eine Erweiterung darstellt, müssen alle Abhängigkeiten des Haupt-Repositories erfüllt sein:
- **Repository:** [UFactory xarm_ros2 (Jazzy)](https://github.com/xArm-Developer/xarm_ros2/tree/jazzy)
- Alle offiziellen UFactory Installationsschritte und Treiber (z.B. xArm-C++-API) müssen funktionsfähig im Hintergrund vorhanden sein.

<br>

### Kern-ROS-2-Pakete
<details>
<summary><b>🛠️ Kern-ROS-2-Pakete anzeigen</b></summary>

```bash
# Build Tools & Audio (Zwingend für PyAudio & Whisper-Mikrofon)
sudo apt update && sudo apt install -y python3-pip python3-pyaudio portaudio19-dev

# Whisper-Modell "small" Download (multilingual EN/DE, zwingend für Sprachbefehle;
# sonst wird es beim ersten Start automatisch geladen)
mkdir -p ~/.cache/whisper.cpp && wget --show-progress -O ~/.cache/whisper.cpp/ggml-small.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin

# MoveIt 2 & Servo
sudo apt install ros-jazzy-moveit ros-jazzy-moveit-servo

# Joystick driver
sudo apt install ros-jazzy-joy ros-jazzy-teleop-twist-joy

# rosbridge (Web-UIs) & CV
sudo apt install ros-jazzy-rosbridge-server ros-jazzy-rosbridge-suite ros-jazzy-cv-bridge

# TF2 & visualization
sudo apt install ros-jazzy-tf2-ros ros-jazzy-rviz2

# RViz 2D Overlay Plugins
sudo apt install ros-jazzy-rviz-2d-overlay-plugins ros-jazzy-rviz-2d-overlay-msgs

# Standard-RMW aller Starter
sudo apt install ros-jazzy-rmw-cyclonedds-cpp

# web_video_server: von Hand installieren (gleicher Name wie das Quellpaket → rosdep überspringt es)
sudo apt install ros-jazzy-web-video-server

# Web UI & Gaze Control Abhängigkeiten (WebKit 4.1 für das Fenster des UX | Nexus Launchers)
sudo apt install python3-pyqt5.qtwebengine python3-opencv python3-av gir1.2-webkit2-4.1
```
</details>

<br>

### Python-Abhängigkeiten
<details>
<summary><b>🛠️ Python-Abhängigkeiten anzeigen</b></summary>

Ubuntu 24.04 sperrt `pip` ins System-Python (PEP 668) → alle Python-Pakete liegen in `~/venv`. `tools/ros_env.sh` sourct ROS 2 Jazzy und setzt den venv in den `PYTHONPATH`, damit ROS-Nodes und Starter ihn sehen. PyAudio und PyQt5 kommen per apt (siehe oben).

```bash
# venv mit Zugriff auf die System-Pakete (rclpy, cv_bridge bleiben sichtbar)
python3 -m venv --system-site-packages ~/venv
touch ~/venv/COLCON_IGNORE # colcon ignoriert den venv
cd ~/mk_dev/dev_ws

# torch + torchvision mit CUDA-Wheels
~/venv/bin/pip install -c tools/venv_requirements.txt \
    --index-url https://download.pytorch.org/whl/cu130 --extra-index-url https://pypi.org/simple torch torchvision

# YOLO, Backend des UX | Nexus Launchers, Gamepad, Bildschirmaufnahme, LLM-Client
~/venv/bin/pip install -c tools/venv_requirements.txt ultralytics flask pygame anthropic av mss \
    websocket-client websockets "setuptools<80"
```
*KRITISCH:* `tools/venv_requirements.txt` hält `numpy<2` (ROS 2 Jazzy `cv_bridge` ist gegen numpy 1.26 gebaut) und `opencv-python<4.12` (neuere Versionen verlangen numpy 2).
</details>

<br>

### 6.1 🛠️ Hardware-Stückliste (BOM) & Physischer Verkabelungsplan

#### Stückliste (Bill of Materials - BOM)

<details>
<summary><b>🔽 Tabelle anzeigen</b> · 9 Komponenten · Roboter · Greifer · Sensoren · Eingabegeräte · PC · Netzwerk</summary>

| Komponente | Modell / Spezifikation | Schnittstelle / Protokoll | Primäre Rolle |
|---|---|---|---|
| **Roboter-Manipulator** | UFactory xArm Lite 6 | Ethernet (Modbus TCP) | 6-DOF leichter kollaborativer Roboterarm |
| **Endeffektor** | xArm Lite 6 Vakuumgreifer | Tool Digital I/O (TGPIO) | Vakuum-Sauggreifer für Pick-and-Place-Aufgaben |
| **Laser-Zielführung** | 5V Rote Linien-/Punkt-Laserdiode | TGPIO Pin 0 | Automatische optische Zielhilfe unter 50 mm Z-Höhe |
| **Stereo-Tiefensensor** | Stereolabs ZED Mini | USB 3.0 (Type-C) | Hochauflösende stereoskopische Tiefe & 3D-Punktwolken |
| **Blicksteuerung** | Tobii Pro Glasses 3 | RTSP (WLAN / Ethernet) | 50/100 Hz binokulare Blickerfassung zur Intentionserkennung |
| **Gamepad-Controller** | Xbox One Elite Series 2 | USB / Bluetooth | Latenzarmes manuelles kartesisches Jogging & Speed-Scaling |
| **VR-Headset** | Meta Quest 3 | HTTPS / WebXR (WLAN) | Immersive stereoskopische 6-DoF Fern-Teleoperation |
| **Host-Workstation** | Intel i9-12900K, RTX A5000 | Ubuntu 24.04 / CUDA | Echtzeit-MoveIt-Servo, YOLO-Inferenz & ROS 2 Core |
| **Netzwerk-Switch** | Unmanaged Gigabit Switch | RJ45 Ethernet | Latenzarme lokale Netzwerk-Backplane für Controller & PC |

</details>

#### Physischer Verkabelungsplan & Netzwerktopologie
<p align="center"><img src="../img/diagrams/hardware_network.svg" width="100%" alt="Verkabelung und Netzwerktopologie"></p>

*Verkabelung und Netzwerktopologie · Quelle: `tools/make_diagrams.py`*

**Firewall (Roboter-PC):** rosbridge (9090/9091) hat keine eigene Zugriffskontrolle → `tools/firewall_setup.sh` lässt nur das Heimnetz und die /24-Netze aus `config/network.yaml` herein (ufw). Ohne Option zeigt es nur den Plan; `--apply` setzt die Regeln (sudo), `--net <cidr> --apply` erlaubt ein weiteres Netz, `--status`, `--undo`.

<br>

### Tobii Pro Glasses 3 Setup & Kalibrierung

**Netzwerk:** Je nach Verbindungsart hat die Brille eine andere IP: **Ethernet (LAN) `192.168.100.xxx`**, **WLAN `192.168.75.xxx`**. Beide stehen in `config/network.yaml` (`tobii.wlan_ip`, `tobii.lan_ip`); `tobii.connection` wählt die genutzte: `auto` (Standard) nimmt die Adresse, deren /24-Netz an einem Interface dieses PCs anliegt, sonst WLAN; `wlan`/`lan` erzwingen eine. Gaze-UI (`gaze_ui`, `gaze_ui_zedm`), `gaze_grasp_routine_tobii_glasses` (Parameter `tobii_ip`, Standard aus derselben Abfrage), Header des UX | Control Interface (früher „Robot Control UI“), UX | Compact Interface (früher „Touch Panel“) und UX | Nexus Launcher lesen sie über `net_get('tobii.ip')`.

Um das Tobii Pro Glasses 3 Setup (mit der Brille, der Kalibrierungskarte und den 4 ArUco-Markern) korrekt zu kalibrieren, müssen zwei separate Schritte durchgeführt werden:

1. **Brillen-Kalibrierung (mit der Kalibrierungskarte):** Dieser Schritt stellt sicher, dass die Kameras in der Brille genau wissen, wohin die Pupillen des Trägers im Raum schauen.
   - **Brille aufsetzen:** Setze die Brille auf und schließe sie an die Recording-Unit an. Stelle sicher, dass die Tobii Pro Controller Software läuft.
   - **Karte positionieren:** Halte die kleine Tobii-Kalibrierungskarte (mit dem markanten Muster) in natürlichem Abstand (ca. 50 bis 80 cm) vor dich.
   - **Blick fixieren:** Schau konzentriert genau auf den **Punkt/das Loch in der Mitte** der Karte. Halte die Karte und den Kopf dabei ruhig.
   - **Kalibrierung starten:** Klicke in der Tobii Software auf "Kalibrieren" und halte den Blick fixiert, bis die Software ein "Erfolgreich" meldet.
   - *Tipp:* Wenn die Brille verrutscht oder abgesetzt wird, sollte dieser Schritt wiederholt werden.

2. **Display-Mapping (mit 4 ArUco-Markern):** Da die Brille jetzt weiß, wohin du im Raum schaust, muss das System noch verstehen, wo sich dein Monitor befindet.
   - **Marker anzeigen:** Starte die Gaze-UI (`gaze_ui_node_tobii_glasses.py`). Die 4 ArUco-Marker werden in den Ecken des UI-Fensters platziert.
   - **Blick zum Monitor:** Setz dich vor den Monitor. Achte darauf, dass die Frontkamera (Szenenkamera) der Brille **alle 4 ArUco-Marker gleichzeitig** im Blickfeld hat.
   - **Erfassung:** Sobald die Szenenkamera alle 4 Marker sieht, berechnet das System automatisch eine perspektivische Transformation (Homographie).
   - **Tracking:** Das System übersetzt nun deinen 3D-Blickvektor aus der Brille in exakte 2D-Mauskoordinaten auf dem Bildschirm. Wenn du zu nah am Bildschirm bist und die Kamera Marker verliert, wird das Tracking pausiert.

<br>

### ZED SDK & Kamera Setup (ZED Mini)

Die ZED Mini Kamera erfordert das offizielle ZED SDK und eine passende CUDA-Version. Installation unter Ubuntu 24.04 mit ROS 2 Jazzy:

1. **NVIDIA-Treiber + CUDA 13**: Treiber `nvidia-open` und `cuda-toolkit-13-5` aus der NVIDIA-Paketquelle für Ubuntu 24.04 (`ubuntu2404`). Danach die CUDA-Pfade **ganz oben** in `~/.bashrc` eintragen (siehe **⚠️ Kritische Systemkonfigurationen** oben).
2. **ZED SDK installieren**: ZED SDK **5.6** für Ubuntu 24, Variante **`cu13`** (CUDA 13), mit dem offiziellen Stereolabs-Installer ([stereolabs.com/developers/release](https://www.stereolabs.com/developers/release)). Ein Hilfsskript im Repo gibt es nicht; der Anleitung von Stereolabs folgen. Der Installer richtet auch die udev-Regel und die Gruppe `zed` ein.
 * *Wichtig:* Die Python-API `pyzed` aus dem Installer in `~/venv` installieren (gleiche Version wie das SDK). Sie zieht numpy 2 nach → danach `~/venv/bin/pip uninstall -y numpy` (numpy 1.26 aus dem System bleibt sichtbar).
3. **ROS Abhängigkeiten**: Installiere das benötigte Point-Cloud-Transport-Paket:
 ```bash
 sudo apt install ros-jazzy-point-cloud-transport
 sudo apt install ros-jazzy-octomap-server
 ```
4. **ZED SDK Source Code [KRITISCH]**: Der ROS 2 Wrapper Quellcode muss exakt zur installierten SDK-Version passen, um Kompilierungsfehler zu vermeiden. In diesem Repository ist der passende Quellcode bereits fest integriert: `zed-ros2-wrapper` und `zed-ros2-interfaces` deklarieren in ihrer `package.xml` jeweils Version `5.6.0` und zielen auf ZED SDK `5.6`. Du musst **keine** weiteren ZED-Repositories manuell clonen oder auschecken!
5. **Wrapper kompilieren**: 
 ```bash
 cd ~/mk_dev/dev_ws
 rm -rf build/zed_* install/zed_* # Alte Fragmente zwingend löschen!
 source tools/ros_env.sh
 colcon build --packages-select zed_interfaces zed_components zed_wrapper robot_vision_cameras_bringup --symlink-install
 ```
6. **Ausführungs-Workflow & RViz Integration**:
 * Starte zunächst die Roboter-Basis (z. B. **Fake Arm** oder **Real Arm**) über den UX | Nexus Launcher. Dies öffnet automatisch **RViz** mit dem vorkonfigurierten Layout (`servo.rviz`).
 * Starte im Anschluss **Robot Vision Bringup (ZED M / IP Cam, YOLO3D, Collision, Grasp)** (Karte im DEV-SETUP-Popup) (oder im Terminal: `ros2 launch robot_vision_cameras_bringup robot_vision_cameras_bringup.launch.py`, mit IP-Kameras zusätzlich `ip_cams:=true`). Dies führt das `robot_vision_cameras_bringup` Paket aus, welches simultan den ZED-Treiber initialisiert, die statische TF-Transformation sendet (um die Kamera relativ zum `link_base` des Roboters auszurichten) und das dynamisch generierte 3D-Stativ publiziert.
 * Die Live-Punktwolke (`PointCloud2`) sowie die Kamera-Achsen erscheinen daraufhin sofort und vollautomatisch in der bereits laufenden RViz-Instanz, ohne dass weitere manuelle Einstellungen nötig sind.

<br>

### Setup & Build
<details>
<summary><b>🛠️ Setup & Build anzeigen</b></summary>

```bash
git clone <repo-url> ~/mk_dev/dev_ws && cd ~/mk_dev/dev_ws

# Installiert alle Basis-Abhängigkeiten des offiziellen xarm_ros2 Repos 
# sowie die unserer eigenen multimodalen Pakete.
# franka_description hat kein Jazzy-apt-Paket → überspringen (nur für die Franka-FR3-Simulation nötig)
source tools/ros_env.sh
rosdep install --from-paths src --ignore-src -r -y --skip-keys franka_description

colcon build --symlink-install
source install/setup.bash
```
</details>

<br>

### Mehrere Rechner (Laptop, Labor-PC, Home-PC)
GitHub ist die einzige Quelle; jeder Rechner hat einen eigenen Klon in `~/mk_dev/dev_ws` (Ubuntu 24.04 + ROS 2 Jazzy, eigener SSH-Key bei GitHub).

| Wann | Befehl / Schritt | Was passiert |
|---|---|---|
| Einmal nach `git clone` | `tools/ws_sync.sh --setup` | Claude-Memory aus `.claude/memory/` (setzt `autoMemoryDirectory` in `.claude/settings.local.json`, alter Pfad `~/.claude/projects/<ws>/memory` wird Symlink), `~/.claude/settings.json` aus `~/ai_dev_workflow_global/config/user-settings.json` über `~/ai_dev_workflow_global/bin/sync.sh` (globale Hooks, Superpowers-Plugin; Fehlendes wird ergänzt, Abweichendes mit Sicherung `settings.json.bak-*` überschrieben, Booleans nur ergänzt; Modell und Effort wählt jeder Rechner selbst), Git-Hooks (`tools/install_hooks.sh`, entfernen mit `--remove`): pre-commit prüft, pre-push veröffentlicht die Projektseiten nach `~/lu4k87.github.io` und pusht dort, post-merge/post-rewrite pullen diesen Checkout mit; klont `~/lu4k87.github.io`, falls er fehlt, meldet fehlendes/veraltetes Blender (→ `tools/install_blender.sh`) |
| Bei jedem Start an einem Rechner | `tools/ws_sync.sh` | Einrichten wie oben, Fast-Forward-Pull (`git merge --ff-only`; Rebase nur bei sauberem Arbeitsbaum, nie `--autostash`), holt Chat-Verläufe (`chat_sync.py`), baut geänderte ROS-Pakete (`colcon build --symlink-install --packages-select …`), nennt uncommittete Dateien und ungepushte Commits |
| Pull ohne Bauen | `tools/ws_sync.sh --no-build` | wie oben, ohne `colcon build` |
| Nur prüfen | `tools/ws_sync.sh --check` | nur lesen (`tools/ws_setup_check.py`): nennt mit Befehl, was auf diesem Rechner fehlt – Memory-Pfad, `~/.claude/settings.json` gegen Vorlage, globale Links, `~/lu4k87.github.io`, Git-Hooks, `origin`-URL, ROS 2 Jazzy, `install/`, apt-Reste, Codex-Freigabe; Exit-Code 1, wenn etwas fehlt |
| Vor dem Rechnerwechsel | committen + `git push` | sonst bleibt die Arbeit auf diesem Rechner |

- **Über Git geteilt:** `AGENTS.md`, `.claude/` (Skills, Agents, Hooks, Mod `ros-safety-status` in `.claude/mods/`, Memory; Vorlage `user-settings.json` liegt in `~/ai_dev_workflow_global/config/`), Karten-Definitionen in `ros2_nexus/launcher_config.json`.
- **Je Rechner, nicht im Git:** `build/`, `install/`, `log/`, `~/.config/ros2_nexus/` (Nexus-Auswahlen `launcher_state.json`, Sicherungen, Einstellungen), `.claude/settings.local.json`, Claude-Chatverläufe (`claude --resume`), Ollama-Modelle, ZED SDK, `isaacsim/`.
- **Blender + MCP-Server:** `tools/install_blender.sh` installiert/aktualisiert die gepinnte Version ohne sudo (`--check` zeigt installierte, gepinnte und neueste Version); Details: Skill `~/ai_dev_workflow_global/skills/blender`.
- **Claude Code:** ein neuer Chat warnt, wenn `origin` voraus ist (Hook `session_overview.py`) → zuerst `tools/ws_sync.sh`.
- **Außerhalb des Labors:** Roboter, Kameras und Tobii (`config/network.yaml`) sind nicht erreichbar → nur Robot | Digital Twin; Robot | Hardware nur vor Ort mit jemandem am Hardware-E-STOP.

---

[⬅ Zurück: Konzept & Architektur](concept.html) · [🏠 Übersicht](../readme-de.html) · [⬆ Nach oben](#top) · [Weiter: System starten & betreiben ➡](running.html)
