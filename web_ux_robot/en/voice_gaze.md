<a name="top"></a>

# 🗣️ Voice & Gaze Control

[🏠 Overview](../readme-en.html) · [🇩🇪 Deutsch](../de/voice_gaze.html) · Chapter 3.4

---

## 3.4 Feature: Multimodal Interaction (Voice & Gaze Control)
*These experimental modules allow for "hands-free" control of the system.*

### Whisper AI Voice Command Pipeline
<p align="center"><img src="../img/diagrams/voice_pipeline.svg" width="100%" alt="Whisper voice command pipeline"></p>

*Whisper voice command pipeline · source: `tools/make_diagrams.py`*

<img src="../img/rcu_speech.png" width="420" alt="Voice commands in the UX | Control Interface">

*UX | Control Interface (formerly Robot Control UI), area **Assistant (VLA-M) › Speech**: **Start Listening** (click the microphone or press X on the gamepad → `/ui/voice_listen_trigger`), the recognized command (`/ui/voice_status`) and the list of the last voice commands.*

### Tobii Gaze Control Pipeline
<p align="center"><img src="../img/diagrams/gaze_pipeline.svg" width="100%" alt="Tobii gaze control pipeline"></p>

*Tobii gaze control pipeline · source: `tools/make_diagrams.py`*

---

<br>

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) `bringup.launch.py` (`whisper_bringup`) &nbsp;&nbsp; <sub><i>`/src/third_party/ros2_whisper/whisper_bringup/launch/bringup.launch.py`</i></sub>

**Purpose & Task:** Local Speech-to-Text AI. Transcribes the microphone stream with Whisper and publishes the spoken words as text.

<details>
<summary><b>🔽 Show details</b> · Run Command · Action Server</summary>

> [!NOTE]
> 💻 **Run Command:**
> ```bash
> # GPU Acceleration (CUDA - Default):
> ros2 launch whisper_bringup bringup.launch.py use_gpu:=true
> 
> # CPU Fallback:
> ros2 launch whisper_bringup bringup.launch.py use_gpu:=false
> ```
>
> - **Listen Window Instead of Continuous Operation:** Inference only runs for `listen_window_ms` (default 7000 ms) after a `listen` trigger on `/ui/voice_listen_trigger` (the listener's recording lasts 5 s), or `dictation_window_ms` (default 10000 ms) after a `dictate` trigger (dictation from the VLA-M section: the listener records up to `dictation_max_s` = 8 s, executes no voice commands and publishes `Listening...` / `Dictation: <text>` / `-- No speech detected --` / `Error: …` on `/ui/voice_dictation`). Before, Whisper transcribed the full buffer every 250 ms even in silence (constant GPU load, log flood). `listen_window_ms: 0` restores continuous mode.
> - **Model & Decoding (`whisper_server/config/whisper.yaml`):** Multilingual `small` model (EN/DE, noticeably cleaner than `base`, ~50-120 ms per pass on the RTX A5000; downloaded to `~/.cache/whisper.cpp` on first start), `language: "auto"`, greedy decoding (`beam_size: 1`), `temperature: 0.0`, `no_context: true`. `initial_prompt` stays empty on purpose: with a command prompt Whisper hallucinated text in silence and ran slower (tested). The bundled whisper.cpp version has no VAD - the old `silero_vad_use_cuda` argument has no effect.
> - **GPU / CPU:** `use_gpu:=true|false`. In the UX | Nexus Launcher (formerly Nexus Webapp) the Speech Control card has a **Whisper CPU | GPU** toggle in the launch popup. With `use_gpu:=false` the launch file additionally loads the **CPU profile** `whisper_cpu.yaml`: `small` needs ~11 s per pass on the CPU - longer than the listener's 5 s recording - so the CPU profile uses `base`, 12 threads and `audio_ctx: 320` (encoder over 6.4 s instead of 30 s): ~0.35-0.75 s per pass, commands recognized after ~3 s (measured on the i9-12900K). The `ggml_cuda_init … found 1 CUDA devices` lines also appear in CPU mode (the library is built with CUDA); what matters is `use gpu = 0` and the `Decoding: … CPU` log line.
> - **Launch arguments (`bringup.launch.py`):** `use_gpu` (default `true`), `active` (default `true`, start with the whisper node active), `device_index` (PyAudio device, `-1` = default), `model_name` and `language` (empty = value from `whisper.yaml` or the CPU profile; applied after the CPU profile).
> - **Performance & Thread-Safety:** The underlying C++ Action Server (`TranscriptManager`) has been heavily fortified with a strict `std::mutex` locking mechanism to entirely eliminate parallel data-race crashes during high-frequency token generation. Additionally, the `Inference` node features a hardened buffer clearing strategy (`audio_ring_->clear()`) which physicaly purges stale audio residuals from the microphone Ring Buffer the exact millisecond the user activates the UI button, mathematically guaranteeing zero "ghost commands" from previous speech.
>
>
> ![Action Server](https://img.shields.io/badge/Action_Server-008080?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/whisper/inference`** | `whisper_idl/action/Inference` | *Action Server providing real-time text transcriptions.* |

</details>

---

<br>

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) `audio_listener.py` &nbsp;&nbsp; <sub><i>`/src/third_party/ros2_whisper/audio_listener/audio_listener/audio_listener.py`</i></sub>

**Purpose & Task:** Handles microphone input for the voice command system. Features an automatic, system-aware fallback logic that explicitly scans for and prioritizes the system-default `pulse` or `default` audio devices, guaranteeing reliable voice capture across different hardware environments.

<details>
<summary><b>🔽 Show details</b> · Run Command · Publishes</summary>

> [!NOTE]
> 💻 **Run Command:**
> ```bash
> ros2 launch whisper_bringup bringup.launch.py use_gpu:=true
> ```
>
>
> ![Publishes](https://img.shields.io/badge/Publishes-green?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`~/audio`** | `std_msgs/Int16MultiArray` | *Publishes the raw audio stream from the microphone.* |

</details>

---

<br>

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) `voice_command_listener.py` &nbsp;&nbsp; <sub><i>`/src/input_devices/voice_command_listener/voice_command_listener/voice_command_listener.py`</i></sub>

**Purpose & Task:** Analyzes discrete single-shot raw text using regex patterns to extract defined action intents: stop ("Stop", "Halt", "Cancel" – halts the motion, discards anything pending), E-STOP ("Emergency stop", "E-stop"), home pose, absolute target pose, scan pose ("Scan the scene"), align tool ("Align TCP"), approach object (object in the manual grasp target field), confirm / discard (path in the MoveIt popup, VLA-M plan; only as a short phrase of up to 3 words and only if exactly one waits; negated – "Don't execute" – it becomes discard; other negated commands such as "Don't go home" trigger nothing), open / close gripper ("Suction off / on"; opening only after "Confirm" unless the gripper reports *open*/*off*), speed level ("Speed three" → `Speed: 3`, "Minimum speed" → `Speed: 1`; raises by one level at most), faster, slower. The patterns live in `COMMAND_PATTERNS` (`voice_command_listener.py`, matched on the normalized text: lower case, ae/oe/ue/ss, no punctuation); the UX | Control Interface executes them via `VOICE_COMMANDS_DATA` (`js/voice.js`); stop and E-STOP win over any other command in the sentence ("Stop, do not approach the object" = stop), also pass during the cooldown (`cooldown_sec`, 3 s) and the node triggers them itself as well (`/ui/emergency_stop_topic`, `/ui/halt_motion`), so they work without an open UX | Control Interface. All other commands run only in a visible tab. Home pose, absolute target pose, scan pose and align tool go through `requestMotion` (`js/motion.js`) like the buttons: with Auto-Move off the motion waits in the MoveIt popup and starts only after "Confirm" (or ▶); "Discard", "Stop", an E-STOP and a lost connection discard it. Test: `src/input_devices/voice_command_listener/test/test_commands.py`. Home needs a clear phrase ("go home", "home position", "reset pose", "initial pose"); a lone "home" or "reset" triggers nothing. Features high tolerance for similar-sounding Whisper outputs (e.g. recognizing "pause" or "power" as "pose"). Implements a robust **3-layer deduplication state machine** to guarantee exactly-once command execution. Whisper noise tags such as `[BLANK_AUDIO]`, `(sighs)` or `*music*` are stripped before matching. The node plays **no sound of its own**: the "robot moves to ..." announcement comes from `robot_motion_handler_movegroup` only once the motion really starts.

<details>
<summary><b>🔽 Show details</b> · Run Command · Subscribes · Publishes · Services · Action Client</summary>

> [!NOTE]
> 💻 **Run Command:**
> ```bash
> # Whisper + listener together (UX | Nexus Launcher card "Speech Control"):
> ros2 launch voice_command_listener voice_listener.launch.py use_gpu:=true
>
> # Listener only (Whisper already running):
> ros2 run voice_command_listener voice_command_listener
> ```
>
>
> ![Subscribes](https://img.shields.io/badge/Subscribes-orange?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/voice_listen_trigger`** | `std_msgs/String` | *Starts one recording from the Web UI or Gamepad (X): `listen` = voice command, `dictate` = dictation for VLA-M (longer, executes no commands).* |
>> | **`/ui/voice_confirm_request`** | `std_msgs/String` | *Question from another node (e.g. Gaze Grasp): id of the question. Opens a short listen window (`confirm_max_s`, default 4 s) in which no voice commands are executed – only Stop / E-Stop keep working and answer the question with No.* |
>
>
> ![Publishes](https://img.shields.io/badge/Publishes-green?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/voice_feedback`** | `std_msgs/String` | *Recognised voice command (e.g. `Home`, `Stop`); the UX \| Control Interface executes it.* |
>> | **`/ui/voice_status`** | `std_msgs/String` | *Status for the UI: `Listening...`, `Transcription: <text>`, `-- No speech detected --`, `Error: …`.* |
>> | **`/ui/voice_dictation`** | `std_msgs/String` | *Dictation text and status for the VLA-M input field (trigger `dictate`).* |
>> | **`/ui/voice_answer`** | `std_msgs/String` | *Answer to the question: `yes <id>` (only from a complete recording and only if the whole sentence is a Yes: "Yes", "Yes, please", "Ja, bitte" – "Yes, wait" does not count), `no <id>` (immediately), `none <id>` (nothing clear).* |
>> | **`/ui/emergency_stop_topic`** | `std_msgs/Empty` | *Voice command `E-Stop` triggers the E-STOP directly.* |
>
>
> ![Action Client](https://img.shields.io/badge/Action_Client-00BCD4?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/whisper/inference`** | `whisper_idl/action/Inference` | *Calls Whisper AI speech recognition Action Server.* |
>> | *-* | *-* | *⚡ **Early Cancellation:** If a valid voice command is identified within the intermediate feedback, the listener instantly triggers the action and sends an early cancel command (`cancel_goal_async()`).* |
>> | *-* | *-* | *🛡️ **3-Layer Deduplication:** **(1)** Feedback text dedup, **(2)** Residual audio detection, **(3)** Global cooldown (parameter `cooldown_sec`, default 3 s).* |
>> | *-* | *-* | *🔒 **Singleton Lock:** Uses `/tmp/voice_command_listener.lock` to prevent duplicate instances.* |
>
>
> ![Services](https://img.shields.io/badge/Services-FF1493?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/voice_cmd/last`** | `std_srvs/srv/Trigger` (Server) | *Returns the last successfully recognized voice command.* |
>> | **`/ui/halt_motion`** | `std_srvs/srv/Trigger` (Client) | *Voice command `Stop` halts the current motion.* |
>
> The `whisper_server` runs the multilingual `small` model with `language: "auto"` for English and German commands (see `whisper.yaml`; no `initial_prompt`, it causes hallucinations in silence).

</details>

---

<br>

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) ![Web UI](https://img.shields.io/badge/Web_UI-0ea5e9?style=flat-square) `gaze_tracker` + Gaze Control window `gaze.html` (N64) &nbsp;&nbsp; <sub><i>`gaze_tracker.py` · `gaze.html` · `js/gaze/`</i></sub>

**Purpose & Task:** The successor of the PyQt window: gaze steering as a web page in its **own window** next to the UX | Control Interface (button *Open Gaze Control* in the Input devices menu of the header; the interface keeps running normally). The node `gaze_tracker` (no UI, moves nothing) reads the Tobii RTSP stream, finds the four ArUco markers, maps the gaze by homography into the marker rectangle and publishes it as `/gaze/point` (JSON `u`, `v` 0…1, `valid`, `markers`, 30 Hz, also while the gaze is lost). The page converts it into window pixels (marker margin and offset under *Calibration*, with a tracker the fields only act in fullscreen (`F`), on the monitor that carries the markers) and drives like the PyQt window: its own watchdog client (kind `gaze`), twists only through the twist gate.

> **Start:**
> ```bash
> ros2 run gaze_control_ui_tobii_glasses gaze_tracker
> ```
> Then open the window, look at **Gaze control** (requests control, approve in the UX | Control Interface on the robot PC) and look at a field for **1.4 s**. Without a tracker the mouse acts as gaze (test mode, banner shown).
>
> - **Layout:** perspectives left (Scene = ZED, Nozzle camera = real cam2 or the virtual tool camera in Robot | Digital Twin, further virtual twin cameras – their images come from the open UX | Control Interface via `BroadcastChannel`, keep that window visible), image with 12 motion fields at the edge (230 × 130 px at 1920 px: X/Y in 8 directions, Z up/down, rotate), actions right (gaze control on/off, speed 1…3, gripper, home – on Robot | Hardware HOME needs a second look within 6 s), STOP always top right.
> - **Dwell:** progress ring around the gaze cursor, 1.4 s (STOP 0.6 s), 1 s lock after switching fields. Motion fields drive while the gaze stays on them.
> - **Mouse mode (no tracker):** only while the mouse button is held on a field. **E-STOP** (click only) sends `/ui/emergency_stop_topic` and also switches gaze control off; without connection the page says so instead of sending.
> - **Halt (checked every cycle, dead-man):** gaze off the field, gaze/markers lost (> 0.3 s / 1 s), window without focus or hidden or closed, control lost, rosbridge lost, E-STOP, gaze control off, page stalled (> 0.2 s without cycle), DOWN at Z ≤ 33 mm or without a Z pose younger than 0.5 s. Second layer: heartbeat/command stream timeout of the watchdog. STOP (gaze 0.6 s, click or `Esc`) also switches gaze control off and halts the running motion.
> - **Tilt correction** keeps the TCP vertical while driving (only with a fresh pose); DOWN never faster than speed 2 and with soft landing from 40 mm.
> - **Open:** *grasp object* (stays in `gaze_grasp_routine_tobii_glasses`), acceptance with the glasses at the robot; the page's button clicks go to UX | Monitoring (like the UX | Control Interface, dwell activations are not counted yet); the PyQt packages' windows stay until the page is accepted.
> - **Tests:** `python3 tools/test_gaze_ui.py` (logic, safety rules, layout), `tools/test_gaze_e2e.py` (page → rosbridge → twist gate, own domain 188, no robot).

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) ![Python UI](https://img.shields.io/badge/Python_UI-8A2BE2?style=flat-square&logo=qt&logoColor=white) `gaze_ui_node_tobii_glasses.py` / `gaze_ui_node_tobii_glasses_zedm.py` (`gaze_control_ui_tobii_glasses`) &nbsp;&nbsp; <sub><i>`/src/input_devices/gaze_control_ui_tobii_glasses/gaze_control_ui_tobii_glasses`</i></sub>

**Purpose & Task:** A master control user interface (PyQt5). Maps gaze points (via RTSP gaze data) to button clicks (e.g., at 1 sec fixation time) and sends movement and gripper commands through the safety chain: own client of `remote_control_watchdog` (kind `gaze`). **GAZE ON** requests control (approve in the UX | Control Interface on the robot PC), **GAZE OFF** releases it; without control no driving, HOME or gripper. Two variants of the script exist for different camera setups:

<details>
<summary><b>🔽 Show details</b> · Features · Run Command · Subscribes · Publishes · Services</summary>

> [!NOTE]
> 💻 **Run Command:**
> ```bash
> # Legacy (Raspberry Pi Camera):
> ros2 run gaze_control_ui_tobii_glasses gaze_ui
> 
> # ZED Mini Camera:
> ros2 run gaze_control_ui_tobii_glasses gaze_ui_zedm
> ```
>
> - **`gaze_ui_node_tobii_glasses.py` (Raspberry Pi):** The classic variant. Utilizes a full-screen Chromium web browser (`QWebEngineView`) in the background to display the HTTP livestream (MJPEG) of the Raspberry Pi camera.
> - **`gaze_ui_node_tobii_glasses_zedm.py` (ZED M):** The modern variant for the 3D Vision setup. Drops the memory-intensive web browser for the main stream. Instead, the node directly subscribes to the ZED camera's ROS topic (`/zed/zed_node/rgb/image_rect_color`), thread-safely converts the ROS image messages (`bgra8`) into native `QImage`/`QPixmap` objects, and renders them as a resource-efficient background label (`bg_label`). The Picture-in-Picture (PiP) view still uses a small web browser for the Pi stream and hides disruptive RPi Cam Control UI elements via JavaScript injection (DOM manipulation).
> 
> **Shared core `gaze_ui_core.py`** (both scripts only provide the camera background; `gaze_ui_zedm --legacy-cam` = background from IP camera cam1; picture-in-picture cam2 top right below HOME/UP):
> - **RTSP & Data Processing:** Connects to the Tobii glasses via the Real-Time Streaming Protocol (RTSP) at `rtsp://192.168.75.xxx:8554/live/all` (`self.g3_ip` = `net_get('tobii.ip')` from `config/network.yaml`: `tobii.connection: auto` picks the Wi-Fi IP `192.168.75.xxx` or, via Ethernet, `192.168.100.xxx`, whichever network is present on the PC) to receive two streams simultaneously. The video stream is processed with OpenCV to detect the ArUco markers, while the data stream (JSON) provides the raw, normalized `gaze2d` coordinates in real-time. 
> - **Homography Mapping:** Detects 4 ArUco markers on the screen corners via the scene camera. Uses `cv2.findHomography` to precisely project the 3D gaze vector (`gaze2d`) from the RTSP stream onto the 2D UI screen absolute pixels.
> - **Subpixel Accuracy:** Applies `cv2.cornerSubPix` during ArUco marker detection to dramatically reduce camera jitter and stabilize the Homography matrix calculation.
> - **Soft-Landing Brake Zone (Z-Axis):** Implements a dedicated safety logic when moving down. A quadratic brake zone starts at `Z = 40.0 mm` to slow down the arm, and a hard stop is enforced at `Z = 33.0 mm` to prevent any table collisions.
> - **Layout "gaze direction = motion direction":** all buttons flush with the screen edge (220 × 120 px at 1920 × 1080, scaled with the window). FORWARD/BACK top/bottom centre, LEFT/RIGHT left/right centre, UP top right, DOWN bottom right, ROTATE Rz+/Rz− top left, HOME top right, GRIPPER bottom right, GAZE + SPEED + status card bottom left. The centre stays free for the scene.
> - **Hit test & dwell:** 40 px tolerance margin around every button (on overlap the nearest wins), gaze point up to 40 px outside the window clamped to the edge, further out = no button (stop); alpha smoothing 0.20. Dwell time 1.0 s with yellow border + fill bar, triggering plays a click (`ui_mouse_click.mp3`, Pygame). Moving = green button, looking away = stop.
> - **Gaze-loss stop:** no `gaze2d` data for > 300 ms (blink, tracker dropout) or a marker homography older than 1 s hides the cursor and stops any motion. Without glasses (no gaze data ever received) the mouse steers (test mode).
> - **Speed levels (SPEED):** 1 / 2 / 3 = 0.05 / 0.10 / 0.15 servo scale, rotation = 5 × translation (level 2 = 0.5 rad/s); starts at level 2; DOWN moves at level 2 at most.
> - **Status card:** control (`yours`, `waiting for approval in UX | Control Interface`, `request denied`, `held by …`, `watchdog offline`), tracking (markers 4/4, gaze lost, mouse mode), Z height from `/ui/eef_position`, speed, gripper. DOWN shows the height as a badge from 40 mm `STOP` from 33 mm and `NO Z` without a Z pose younger than 0.5 s (neither can be triggered).
> - **Buttons:** GAZE (gaze control ON/OFF, starts OFF; while OFF all other buttons are dashed and locked), SPEED, HOME ⌂ (home pose), GRIPPER (one toggle, vacuum ON/OFF); 1 s lock after switch buttons.
>
>
> ![Subscribes](https://img.shields.io/badge/Subscribes-orange?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/eef_position`** | `std_msgs/Float32MultiArray` | *Receives the current end-effector position for the Z-axis brake logic.* |
>> | **`/remote/control_state`** | `std_msgs/String` (JSON) | *Control lock of `remote_control_watchdog`: owner, open requests, answers.* |
>> | **`/ui/gripper_state`** | `std_msgs/String` (latched) | *Gripper state from the Servo node (`closed` only after the driver confirms); drives the gripper chip.* |
>> | **`/zed/zed_node/rgb/image_rect_color`** | `sensor_msgs/Image` | *(ZED M variant only) Receives the camera feed.* |
>
>
> ![Publishes](https://img.shields.io/badge/Publishes-green?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/remote/twist`** | `std_msgs/String` (JSON) | *Cartesian jogging to the watchdog's twist gate (control lock, heartbeat, E-STOP, floor guard, `max_speed`); no commands → zero twist.* |
>> | **`/remote/heartbeat`** | `std_msgs/String` (JSON) | *Heartbeat every 250 ms, kind `gaze`.* |
>> | **`/remote/control_request`** | `std_msgs/String` (JSON) | *`request` on GAZE ON, `release`/`cancel` on GAZE OFF and on close.* |
>> | **`/ui/gripper_cmd`** | `std_msgs/String` | *`close` / `open` to the Servo node (`xarm_joystick_input`), which picks the gripper type, blocks closing in Mixed Reality and reports `/ui/gripper_state` – the watchdog sees a held part (speed level 6 → level-5 speed). Gripper button, only with control.* |
>
>
> ![Services](https://img.shields.io/badge/Services-FF1493?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/execute_initial_pose`** | `std_srvs/srv/Trigger` (Client) | *Triggers the robot to move to its home pose (only with control).* |

</details>

---

<br>

### ![Node](https://img.shields.io/badge/Node-blue?style=flat-square) `gaze_grasp_routine_tobii_glasses.py` (`gaze_grasp_routine_tobii_glasses`) &nbsp;&nbsp; <sub><i>`/src/input_devices/gaze_grasp_routine_tobii_glasses/gaze_grasp_routine_tobii_glasses/gaze_grasp_routine_tobii_glasses.py`</i></sub>

**Purpose & Task:** Enables "telepathic" hands-free object selection and grasping via Tobii Glasses 3.

**Safeguards:** a gaze point counts only while the video frame and the gaze sample are younger than 0.3 s (`GAZE_TIMEOUT_S`) – a frozen RTSP stream resets the dwell and shows *TOBII STREAM FROZEN - no gaze* instead of starting the sequence. Each partial move is watched in two steps (`/ui/execute_move_to_pose` answers when the move starts, not when it arrives): within `move_start_timeout` (parameter, default 10 s) the motion handler has to answer or report busy on `/ui/motion_busy`; while it reports busy, the answer may take at most `move_timeout` (default 60 s) in total. After that the sequence is aborted and a late answer does not continue it. Because the request may still start late, the gaze selection stays blocked (*NO ANSWER FROM MOTION HANDLER*) until it is certain that the request no longer moves the arm: the late answer rejects it (e.g. after an E-STOP), the move ran after all (first busy, then idle), or the motion handler was restarted.

<details>
<summary><b>🔽 Show details</b> · Run Command · Services · Subscribes · Publishes · Parameters</summary>

> [!NOTE]
> 💻 **Run Command:**
> ```bash
> # Part of RUN DEV SETUP (Robot | Digital Twin and Robot | Hardware) in the UX | Nexus Launcher:
> # card "Eyetracker - Gaze Control", mode Real World (mode UI Gaze starts the tracker `gaze_tracker` of the Gaze Control page instead)
> ros2 run gaze_grasp_routine_tobii_glasses gaze_grasp_routine_tobii_glasses --ros-args -p tobii_ip:=192.168.100.xxx -p dwell_threshold:=2.0
> ```
>
> - **Dwell-Time Selection:** Connects to the Tobii glasses RTSP stream. A background process runs YOLOv8 object detection on the live video stream. If the user's eye-gaze fixates on a recognized object's bounding box for **2.0 seconds** (Dwell-Time, parameter `dwell_threshold`), the system locks onto the target and asks back (next item) – the dwell alone does not move the robot.
> - **Confirmation before the move (Yes / No):** After the dwell the routine asks by voice *"Do you want to grasp object: blue cube?"* (question `_voice_do_you_want_to_grasp.mp3` + object name; without the file only the click and the object name play). The robot moves only after **Yes**: spoken ("Yes", "Ja" …) or **A** on the Xbox controller. **No** ("No", "Nein", "Stop" …), **X** on the controller or no answer within `confirm_timeout` (default 10 s after the announcement) discard the selection, the robot stays where it is. Yes counts only once the question has been spoken (at least 1 s), No immediately; on the controller only a fresh press counts (a held button does not answer), No wins over Yes. The spoken answer is recorded by the `voice_command_listener` (`/ui/voice_confirm_request` → `/ui/voice_answer`, Whisper must be running): Yes only if the whole sentence is a Yes ("Yes", "Yes, please", "Ja, bitte" – not "Yes, wait"), otherwise it keeps listening until the deadline. While the question is open, the gamepad node does not run the normal action of the two buttons (`/ui/confirm_buttons`: A does not toggle the gripper, X does not start a voice command). After No or an expired deadline the same object can only be selected again once the gaze has been away from it for 1 s. While the gamepad is in use (button, stick, trigger) and for 2 s afterwards a gaze does not count as a selection (*GAMEPAD IN USE - gaze selection paused*) – whoever drives with the gamepad looks at the object while doing so. If *gripper off* or *home* was remapped to A or X (Settings › Gamepad), the answer is by voice only; the buttons keep their action. The Tobii window shows *GRASP <object>? Yes / No - A / X* with the remaining time.
> - **Homography-based Precision Localization:** After selection, the robot moves to a central "Show Scene" position. The End-Effector (EEF) camera scans the table for 12 known ArUco markers to compute a highly precise `cv2.findHomography` transformation matrix. It then finds the selected object again using YOLO and maps its exact pixel coordinates perfectly into the robot's 3D base reference frame (`cv2.perspectiveTransform`), moving the EEF to hover exactly above the target.
> - **Robust ArUco Tracking:** Detects the markers twice - in the normal and in the horizontally mirrored image - so a calibration board that was accidentally printed mirrored still works. Detection deliberately runs on the raw grayscale image (CLAHE amplified noise inside the markers).
> - **Safety Verification Delay:** Waits 3 seconds after calculating the target coordinates before moving (timer in the hover state). This allows the operator to visually confirm the computed grasping point in the EEF camera before the robot commits to the movement.
> - **Visual Feedback:** Displays two live OpenCV windows: One showing the Tobii stream (with YOLO boxes, gaze point, and dwell-time progress) and a second continuous live-feed ("EEF Debug View") streaming the robot's end-effector camera instantly upon startup via a dedicated background thread.
>
> > [!CAUTION]
> > **Critical Hardware Setup: ArUco Marker Grid**
> > For the homography transformation to work and prevent dangerous collisions, exactly 12 ArUco markers (Size: 3x3 cm, Dictionary: DICT_4X4_50) must be permanently fixed flat on the table (Z=0). The center of each marker must be placed exactly at these coordinates in the robot's base frame:
> > - **ID 0:** X=150mm, Y=150mm  |  **ID 1:** X=150mm, Y=0mm
> > - **ID 2:** X=150mm, Y=-150mm |  **ID 3:** X=150mm, Y=-250mm
> > - **ID 4:** X=250mm, Y=200mm  |  **ID 5:** X=400mm, Y=200mm
> > - **ID 6:** X=425mm, Y=100mm  |  **ID 7:** X=425mm, Y=0mm
> > - **ID 8:** X=425mm, Y=-100mm |  **ID 9:** X=425mm, Y=-200mm
> > - **ID 10:** X=350mm, Y=-200mm|  **ID 11:** X=250mm, Y=-200mm
>
>
> ![Services](https://img.shields.io/badge/Services-FF1493?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/execute_move_to_pose`** | `xarm_msgs/srv/MoveCartesian` (Client) | *Commands the robot to execute scan poses and hover over detected targets. Every move only with control: own watchdog client `Gaze Grasp (Tobii)`; a dwell without control sends a request (approve in the UX \| Control Interface), the window shows `NO CONTROL: …`. A running move is not aborted on losing control (E-STOP stops it).* |
>
>
> ![Subscribes](https://img.shields.io/badge/Subscribes-orange?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/ui/sound_enabled`** | `std_msgs/Bool` | *Mutes the acoustic feedback together with the Web UI sound toggle.* |
>> | **`/ui/motion_busy`** | `std_msgs/Bool` (latched) | *Motion handler busy/idle: extends the wait for a running partial move and lifts the block after a missing answer.* |
>> | **`/remote/control_state`** | `std_msgs/String` (latched) | *Control lock of the watchdog (who has control).* |
>> | **`/joy`** | `sensor_msgs/Joy` | *Gamepad for the confirmation: A = Yes, X = No (buttons via `confirm_button_yes` / `confirm_button_no`).* |
>> | **`/ui/pad_map_buttons`** | `std_msgs/Int32MultiArray` (latched) | *Gamepad button mapping: if "gripper off" or "home" sits on an answer button, the routine asks by voice only.* |
>> | **`/ui/voice_answer`** | `std_msgs/String` | *Spoken answer from the `voice_command_listener`: `yes <id>` / `no <id>` / `none <id>` (nothing understood → keep listening). Answers to an old question do not count.* |
>
> ![Publishes](https://img.shields.io/badge/Publishes-green?style=flat-square)
>
>> | Topic / Interface | Msg Type | Description |
>> |---|---|---|
>> | **`/remote/heartbeat`** · **`/remote/control_request`** | `std_msgs/String` | *Watchdog client `Gaze Grasp (Tobii)`: heartbeat and control request.* |
>> | **`/ui/voice_confirm_request`** | `std_msgs/String` | *Id of the open question: the `voice_command_listener` records the answer (only after the announcement).* |
>> | **`/ui/confirm_buttons`** | `std_msgs/Int32MultiArray` (latched) | *`[yes button, no button]` while the question is open, empty otherwise (0.5 s after the answer): `xarm_joystick_input` then does not run the normal action of these buttons.* |
>
> ![Parameters](https://img.shields.io/badge/Parameters-yellow?style=flat-square)
>
>> | Parameter | Default | Description |
>> |---|---|---|
>> | `tobii_ip` | `net_get('tobii.ip')` | *IP of the Tobii Glasses 3 from `config/network.yaml` (`tobii.connection: auto`): `192.168.100.xxx` via Ethernet (LAN), `192.168.75.xxx` via Wi-Fi; fallback `192.168.100.xxx`.* |
>> | `dwell_threshold` | `2.0` | *Fixation time [s] on an object before it is selected.* |
>> | `confirm_timeout` | `10.0` | *Wait [s] after the announcement for Yes / No (at most 20); after that the selection is discarded.* |
>> | `confirm_button_yes` · `confirm_button_no` | `0` (A) · `2` (X) | *Button index in `/joy` for Yes and No.* |
>> | `move_start_timeout` | `10.0` | *Max. wait [s] until the motion handler answers or reports busy (`/ui/motion_busy`); then the sequence is aborted and stays blocked until the old request can no longer move the arm.* |
>> | `move_timeout` | `60.0` | *Max. wait [s] for the answer of `/ui/execute_move_to_pose` while the motion handler reports busy; then the sequence is aborted and stays blocked.* |
>
> *The gaze data does not arrive over a ROS topic — it is read straight from the Tobii Glasses 3 RTSP stream (`rtsp://<tobii-ip>:8554/live/all`, JSON field `gaze2d`). Object detection runs node-internally via YOLOv8 on that same stream.*

</details>

---

[⬅ Previous: 3D Vision & Autonomous Grasping](vision_grasping.html) · [🏠 Overview](../readme-en.html) · [⬆ Top](#top) · [Next: VR Teleoperation (Meta Quest 3) ➡](vr_quest3.html)
