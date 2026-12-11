<a name="top"></a>

# 📦 Installation & Requirements

[🏠 Overview](../readme-en.html) · [🇩🇪 Deutsch](../de/installation.html) · Chapter 6

**Contents:** [6. 📦 Dependencies & Requirements](#6--dependencies--requirements)

> [!TIP]
> **New workstation?** The [setup guide](../operate_setup_guide.html) (DE/EN, linked from the project docs – footer button **Project docs** in the UX | Nexus Launcher, formerly Nexus Webapp) walks through all steps as a checklist – hardware, Ubuntu, ROS 2, workspace, network, acceptance – optionally for a pre-installed PC.

---

## 6. 📦 Dependencies & Requirements

<br>

### System Requirements

<details>
<summary><b>🔽 Show table</b> · 11 components · OS · ROS 2 · MoveIt 2 · Python · ZED SDK · CUDA</summary>

| Component | Version / Details |
|-----------|-----------------|
| **OS** | *Ubuntu 24.04 LTS (Noble)* |
| **ROS 2** | *Jazzy Jalisco (LTS), RMW `rmw_cyclonedds_cpp`* |
| **MoveIt 2** | *v2.12 (apt `ros-jazzy-moveit`)* |
| **Python** | *v3.12, packages in `~/venv` (`tools/venv_requirements.txt`)* |
| **OpenCV** | *v4.11 (`opencv-python` < 4.12 in `~/venv`)* |
| **YOLO / Ultralytics** | *v8.4* |
| **ZED SDK** | *v5.6 `cu13` for Ubuntu 24 (official Stereolabs installer)* |
| **CUDA** | *13 (`cuda-toolkit-13-5`, NVIDIA package source)* |
| **Pygame** | *v2.6.1* |
| **Build System** | *`colcon`* |
| **Compiler** | *GCC 13 (C++17)* |

</details>

<br>

### ⚠️ Critical System Configurations (Troubleshooting)

> [!WARNING]
> **1. `.bashrc` Configuration (CUDA & UX | Nexus Launcher Compatibility)**
> When launching the ZED camera (which requires CUDA) via the UX | Nexus Launcher, the backend spawns terminals as a *non-interactive shell*. As a result, Ubuntu aborts the loading of your `~/.bashrc` very early. To prevent the ZED SDK from falling back to CPU rendering (which causes massive stuttering!), you **must** place all CUDA and ROS environment variables at the **very top** of your `~/.bashrc` (before the `case $- in *i*) ;; *) return;; esac` block!). Example of a correct `.bashrc` header:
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
> Ubuntu 24.04 defaults to the Wayland display server. In combination with NVIDIA GPUs and RViz2 (Ogre3D engine), this often leads to catastrophic framerates and heavily stuttering 3D point clouds. 
> Check your system in the terminal: `echo $XDG_SESSION_TYPE`
> If the output is `wayland`, log out of your Ubuntu session, click the gear icon in the bottom right corner, and select **Ubuntu on Xorg (X11)** before logging back in.
> **To make this permanent:** Edit `sudo nano /etc/gdm3/custom.conf` and uncomment `WaylandEnable=false` under the `[daemon]` section, then reboot.

<br>

### Base System (Core Prerequisite)

The absolute core prerequisite for this workspace is the official UFactory ROS 2 package. Because this repository acts as an extension, all dependencies of the main repository must be met:
- **Repository:** [UFactory xarm_ros2 (Jazzy)](https://github.com/xArm-Developer/xarm_ros2/tree/jazzy)
- All official UFactory installation steps and drivers (e.g., xArm-C++-API) must be fully functional in the background.

<br>

### Core ROS 2 Packages
<details>
<summary><b>🛠️ Show Core ROS 2 Packages</b></summary>

```bash
# Build Tools & Audio (Required for PyAudio & Whisper microphone)
sudo apt update && sudo apt install -y python3-pip python3-pyaudio portaudio19-dev

# Whisper "small" model download (multilingual EN/DE, required for voice commands;
# otherwise downloaded automatically on the first start)
mkdir -p ~/.cache/whisper.cpp && wget --show-progress -O ~/.cache/whisper.cpp/ggml-small.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin

# MoveIt 2 & Servo
sudo apt install ros-jazzy-moveit ros-jazzy-moveit-servo

# Joystick driver
sudo apt install ros-jazzy-joy ros-jazzy-teleop-twist-joy

# rosbridge (Web UIs) & CV
sudo apt install ros-jazzy-rosbridge-server ros-jazzy-rosbridge-suite ros-jazzy-cv-bridge

# TF2 & visualization
sudo apt install ros-jazzy-tf2-ros ros-jazzy-rviz2

# RViz 2D Overlay Plugins
sudo apt install ros-jazzy-rviz-2d-overlay-plugins ros-jazzy-rviz-2d-overlay-msgs

# Default RMW of all launchers
sudo apt install ros-jazzy-rmw-cyclonedds-cpp

# web_video_server: install by hand (same name as the source package → rosdep skips it)
sudo apt install ros-jazzy-web-video-server

# Web UI & Gaze Control Dependencies (WebKit 4.1 for the UX | Nexus Launcher window)
sudo apt install python3-pyqt5.qtwebengine python3-opencv python3-av gir1.2-webkit2-4.1
```
</details>

<br>

### Python Dependencies
<details>
<summary><b>🛠️ Show Python Dependencies</b></summary>

Ubuntu 24.04 blocks `pip` into the system Python (PEP 668) → all Python packages go into `~/venv`. `tools/ros_env.sh` sources ROS 2 Jazzy and puts the venv into `PYTHONPATH`, so ROS nodes and launchers see it. PyAudio and PyQt5 come from apt (see above).

```bash
# venv with access to the system packages (rclpy, cv_bridge stay visible)
python3 -m venv --system-site-packages ~/venv
touch ~/venv/COLCON_IGNORE # colcon ignores the venv
cd ~/mk_dev/dev_ws

# torch + torchvision with CUDA wheels
~/venv/bin/pip install -c tools/venv_requirements.txt \
    --index-url https://download.pytorch.org/whl/cu130 --extra-index-url https://pypi.org/simple torch torchvision

# YOLO, UX | Nexus Launcher backend, gamepad, screen capture, LLM client
~/venv/bin/pip install -c tools/venv_requirements.txt ultralytics flask pygame anthropic av mss \
    websocket-client websockets "setuptools<80"
```
*CRITICAL:* `tools/venv_requirements.txt` pins `numpy<2` (ROS 2 Jazzy `cv_bridge` is built against numpy 1.26) and `opencv-python<4.12` (newer versions need numpy 2).
</details>

<br>

### 6.1 🛠️ Hardware Bill of Materials (BOM) & Physical Wiring

#### Bill of Materials (BOM)

<details>
<summary><b>🔽 Show table</b> · 9 components · robot · gripper · sensors · input devices · PC · network</summary>

| Component | Model / Specification | Interface / Protocol | Primary Role |
|---|---|---|---|
| **Robot Manipulator** | UFactory xArm Lite 6 | Ethernet (Modbus TCP) | 6-DOF lightweight collaborative robotic arm |
| **End-Effector** | xArm Lite 6 Vacuum Gripper | Tool Digital I/O (TGPIO) | Vacuum suction gripper for object pick-and-place |
| **Laser Guidance** | 5V Red Line/Dot Laser Diode | TGPIO Pin 0 | Automatic optical targeting aid under 50 mm Z-height |
| **Stereo Depth Sensor** | Stereolabs ZED Mini | USB 3.0 (Type-C) | High-resolution stereoscopic depth & 3D point cloud capture |
| **Gaze control** | Tobii Pro Glasses 3 | RTSP (Wi-Fi / Ethernet) | 50/100 Hz binocular gaze tracking for intention detection |
| **Gamepad Controller** | Xbox One Elite Series 2 | USB / Bluetooth | Low-latency manual Cartesian jogging & velocity scaling |
| **VR Headset** | Meta Quest 3 | HTTPS / WebXR (Wi-Fi) | Immersive 6-DoF stereoscopic remote teleoperation |
| **Host Workstation** | Intel i9-12900K, RTX A5000 | Ubuntu 24.04 / CUDA | Real-time MoveIt Servo, YOLO inferencing, & ROS 2 Core |
| **Network Switch** | Unmanaged Gigabit Switch | RJ45 Ethernet | Low-latency local network backplane for controller & PC |

</details>

#### Physical Wiring & Network Topology
<p align="center"><img src="../img/diagrams/hardware_network.svg" width="100%" alt="Physical wiring and network topology"></p>

*Physical wiring and network topology · source: `tools/make_diagrams.py`*

**Firewall (robot PC):** rosbridge (9090/9091) has no access control of its own → `tools/firewall_setup.sh` lets in only the home network and the /24 networks from `config/network.yaml` (ufw). Without options it only shows the plan; `--apply` sets the rules (sudo), `--net <cidr> --apply` allows another network, `--status`, `--undo`.

<br>

### Tobii Pro Glasses 3 Setup & Calibration

**Network:** Depending on how the glasses are connected they have a different IP: **Ethernet (LAN) `192.168.100.xxx`**, **Wi-Fi `192.168.75.xxx`**. Both are set in `config/network.yaml` (`tobii.wlan_ip`, `tobii.lan_ip`); `tobii.connection` selects which one is used: `auto` (default) takes the address whose /24 network is present on an interface of this PC, otherwise Wi-Fi; `wlan`/`lan` force one. The Gaze UI (`gaze_ui`, `gaze_ui_zedm`), `gaze_grasp_routine_tobii_glasses` (parameter `tobii_ip`, default from the same lookup), the UX | Control Interface (formerly Robot Control UI) header, the UX | Compact Interface (formerly Touch Panel) and the UX | Nexus Launcher all read it via `net_get('tobii.ip')`.

To correctly calibrate the Tobii Pro Glasses 3 setup (using the glasses, the calibration card, and the 4 ArUco markers on the UI), two separate steps must be performed:

1. **Glasses Calibration (using the Calibration Card):** This step ensures that the cameras inside the glasses accurately map the wearer's pupils to 3D space.
   - **Put on Glasses:** Put on the glasses and connect them to the recording unit. Ensure the Tobii Pro Controller software is running.
   - **Position the Card:** Hold the small Tobii calibration card (with the distinctive pattern) in front of you at a natural distance (about 50 to 80 cm).
   - **Fixate Gaze:** Focus strictly on the **dot/hole in the center** of the card. Keep the card and your head as still as possible.
   - **Start Calibration:** Click "Calibrate" in the Tobii software and keep your gaze fixated until the software reports a success.
   - *Tip:* If the glasses shift or you take them off, you should repeat this step.

2. **Display Mapping (using 4 ArUco Markers):** Now that the glasses know where you are looking in space, the system needs to understand where your monitor is located.
   - **Show Markers:** Start the Gaze UI (`gaze_ui_node_tobii_glasses.py`). The 4 ArUco markers will be prominently displayed in the corners of the UI window.
   - **Look at Monitor:** Sit in front of the monitor. Ensure that the front camera (scene camera) of the glasses has **all 4 ArUco markers simultaneously** in its field of view.
   - **Tracking:** Once the scene camera sees all 4 markers, the system automatically computes a perspective transformation (homography). It then translates your 3D gaze vector from the glasses into exact 2D mouse coordinates on the screen. If you get too close to the screen and the scene camera loses sight of the markers, tracking will pause.

<br>

### ZED SDK & Camera Setup (ZED Mini)

The ZED Mini camera requires the official ZED SDK and a matching CUDA version. Installation on Ubuntu 24.04 with ROS 2 Jazzy:

1. **NVIDIA driver + CUDA 13**: driver `nvidia-open` and `cuda-toolkit-13-5` from the NVIDIA package source for Ubuntu 24.04 (`ubuntu2404`). Then put the CUDA paths at the **top** of `~/.bashrc` (see **⚠️ Critical System Configurations** above).
2. **Install ZED SDK**: ZED SDK **5.6** for Ubuntu 24, variant **`cu13`** (CUDA 13), from the official Stereolabs installer ([stereolabs.com/developers/release](https://www.stereolabs.com/developers/release)). There is no helper script in the repo; follow the Stereolabs instructions. The installer also sets up the udev rule and the `zed` group.
 * *Important:* install the Python API `pyzed` from the installer into `~/venv` (same version as the SDK). It pulls in numpy 2 → afterwards `~/venv/bin/pip uninstall -y numpy` (numpy 1.26 from the system stays visible).
3. **ROS Dependencies**: Install the required point cloud transport package:
 ```bash
 sudo apt install ros-jazzy-point-cloud-transport
 sudo apt install ros-jazzy-octomap-server
 ```
4. **ZED SDK Source Code [CRITICAL]**: The ROS 2 Wrapper source code must precisely match the installed SDK version to avoid compilation errors. This repository already includes the matching source code permanently embedded: `zed-ros2-wrapper` and `zed-ros2-interfaces` both declare version `5.6.0` in their `package.xml` and target ZED SDK `5.6`. You do **not** need to clone or check out any ZED repositories manually.
5. **Build the Wrapper**: 
 ```bash
 cd ~/mk_dev/dev_ws
 rm -rf build/zed_* install/zed_* # Clean old artifacts first!
 source tools/ros_env.sh
 colcon build --packages-select zed_interfaces zed_components zed_wrapper robot_vision_cameras_bringup --symlink-install
 ```
6. **Execution Workflow & RViz Integration**:
 * First, launch the robot base (e.g., **Fake Arm** or **Real Arm**) via the UX | Nexus Launcher. This automatically opens **RViz** with the pre-configured layout (`servo.rviz`).
 * Next, launch **Robot Vision Bringup (ZED M / IP Cam, YOLO3D, Collision, Grasp)** (card in the DEV SETUP popup) (or in a terminal: `ros2 launch robot_vision_cameras_bringup robot_vision_cameras_bringup.launch.py`, add `ip_cams:=true` for the IP cameras). This executes the `robot_vision_cameras_bringup` package, which simultaneously initializes the ZED wrapper, broadcasts the static TF (aligning the camera to the robot's `link_base`), and publishes the dynamically generated 3D tripod visualization.
 * The live Point Cloud (`PointCloud2`) and the camera axes will instantly and automatically appear in the already running RViz instance without any manual configuration.

<br>

### Setup & Build
<details>
<summary><b>🛠️ Show Setup & Build</b></summary>

```bash
# Clone and initialize
git clone <repo-url> ~/mk_dev/dev_ws
cd ~/mk_dev/dev_ws

# Install dependencies
# This installs all base dependencies of the official xarm_ros2 repo 
# as well as the dependencies of our own multimodal packages.
# franka_description has no Jazzy apt package → skip it (only needed for the Franka FR3 simulation)
source tools/ros_env.sh
rosdep install --from-paths src --ignore-src -r -y --skip-keys franka_description

# Build the workspace
colcon build --symlink-install

# Source the workspace
source install/setup.bash
```
</details>

<br>

### Several Computers (Laptop, Lab PC, Home PC)
GitHub is the only source; each computer has its own clone in `~/mk_dev/dev_ws` (Ubuntu 24.04 + ROS 2 Jazzy, own SSH key at GitHub).

| When | Command / step | What happens |
|---|---|---|
| Once after `git clone` | `tools/ws_sync.sh --setup` | Claude memory from `.claude/memory/` (sets `autoMemoryDirectory` in `.claude/settings.local.json`, old path `~/.claude/projects/<ws>/memory` becomes a symlink), `~/.claude/settings.json` from `~/ai_dev_workflow_global/config/user-settings.json` via `~/ai_dev_workflow_global/bin/sync.sh` (global hooks, Superpowers plugin; missing values are added, differing ones overwritten with a backup `settings.json.bak-*`, booleans only added; model and effort stay your choice), Git hooks (`tools/install_hooks.sh`, remove with `--remove`): pre-commit checks, pre-push publishes the project pages to `~/lu4k87.github.io` and pushes there, post-merge/post-rewrite pull that checkout along; clones `~/lu4k87.github.io` if missing, reports a missing/outdated Blender (→ `tools/install_blender.sh`) |
| Every start on a computer | `tools/ws_sync.sh` | setup as above, fast-forward pull (`git merge --ff-only`; rebase only with a clean working tree, never `--autostash`), fetches chat histories (`chat_sync.py`), builds changed ROS packages (`colcon build --symlink-install --packages-select …`), lists uncommitted files and unpushed commits |
| Pull without building | `tools/ws_sync.sh --no-build` | as above, without `colcon build` |
| Check only | `tools/ws_sync.sh --check` | read-only (`tools/ws_setup_check.py`): lists what is missing on this computer with the fix command – memory path, `~/.claude/settings.json` vs. template, global links, `~/lu4k87.github.io`, Git hooks, `origin` URL, ROS 2 Jazzy, `install/`, apt leftovers, Codex trust; exit code 1 if something is missing |
| Before switching computers | commit + `git push` | otherwise the work stays on this computer |

- **Shared via Git:** `AGENTS.md`, `.claude/` (skills, agents, hooks, mod `ros-safety-status` in `.claude/mods/`, memory; template `user-settings.json` lives in `~/ai_dev_workflow_global/config/`), card definitions in `ros2_nexus/launcher_config.json`.
- **Per computer, not in Git:** `build/`, `install/`, `log/`, `~/.config/ros2_nexus/` (Nexus selections `launcher_state.json`, backups, settings), `.claude/settings.local.json`, Claude chat history (`claude --resume`), Ollama models, ZED SDK, `isaacsim/`.
- **Blender + MCP server:** `tools/install_blender.sh` installs/updates the pinned version without sudo (`--check` shows installed, pinned and newest version); details: skill `~/ai_dev_workflow_global/skills/blender`.
- **Claude Code:** a new chat warns when `origin` is ahead (hook `session_overview.py`) → run `tools/ws_sync.sh` first.
- **Away from the lab:** robot, cameras and Tobii (`config/network.yaml`) are unreachable → Robot | Digital Twin only; Robot | Hardware only on site with someone at the E-STOP.

---

[⬅ Previous: Concept & Architecture](concept.html) · [🏠 Overview](../readme-en.html) · [⬆ Top](#top) · [Next: Running the System ➡](running.html)
