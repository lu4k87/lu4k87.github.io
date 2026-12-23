<a name="top"></a>

# 🚀 System starten & betreiben

[🏠 Übersicht](../readme-de.html) · [🇬🇧 English](../en/running.html) · Kapitel 1.1, 7

**Inhalt:** [1.1 ⚡ 5-Minuten Quickstart (Reine Simulation)](#11--5-minuten-quickstart-reine-simulation) · [7. 🚀 Ausführung: Systemstart](#7--ausführung-systemstart)

---

## 1.1 ⚡ 5-Minuten Quickstart (Reine Simulation)

> [!TIP]
> **Kein physischer Roboter oder Hardware erforderlich!** Du kannst den gesamten Software-Stack (Digital Twin in der Simulation, RViz2, UX | Control Interface (früher „Robot Control UI“) und UX | Monitoring, früher „Monitoring Dashboard“) sofort auf deinem lokalen PC bauen, starten und testen.

### 1. Workspace bauen & sourcen
```bash
cd ~/mk_dev/dev_ws
colcon build --symlink-install
source install/setup.bash
```

### 2. Zentrales Prozess-Cockpit starten (UX | Nexus Launcher)
```bash
./ros2_nexus/ros2_nexus_web_start.sh
```
*Dies startet den lokalen Prozess-Manager-Daemon (`http://localhost:8080`) und öffnet den UX | Nexus Launcher (früher „Nexus Webapp“) als rahmenloses Fenster, das nur das Start-Popup zeigt (Fallback: Chrome-App-Fenster oder Standardbrowser, siehe 7.2).*

### 3. Simulation starten & Web-UIs erkunden
1. Die **UX | Nexus Launcher** öffnet sich direkt mit dem **RUN DEV SETUP**-Popup als **Cockpit** mit drei Spalten: links **Roboter** (xArm Lite 6 bestätigen, *Roboter wechseln*), in der Mitte **Komponenten**, rechts **Prüfung vor dem Start** und **Läuft**; oben rechts steht der Umschalter **Robot | Digital Twin** / **Robot | Hardware**, unten **EXECUTE**.
   * **EXECUTE** startet das simulierte xArm Lite 6 `ros2_control` Hardware-Interface, MoveIt 2 Servo + MoveGroup, RViz2, die virtuelle Linearachse und das UX | Control Interface inkl. WebSocket ROS Bridge (`ws://localhost:9090`) und Videoserver (8082). Vision, Sprachbefehle, Blicksteuerung und VR sind weitere Karten im selben Popup und lassen sich abwählen.
2. Öffne die **UX | Control Interface** (`http://localhost:8081`):
   * Teste kartesisches XYZ-Jogging, bewege die Joint-Slider oder fahre die Home-Pose an. *(Die Greifer-Buttons steuern den Greifer direkt — siehe 3.6.)*
3. Öffne das **UX | Monitoring** (`http://localhost:8083/`) – eine Karte im RUN DEV SETUP (siehe [8](monitoring.html)).
   * Verfolge Systemlast, den ROS-2-Node-Graphen mit Live-Raten (Hz, Bandbreite), Roboter-Nutzung und Sessions.


---
<br>

## 7. 🚀 Ausführung: Systemstart

Dieser Abschnitt beschreibt Schritt für Schritt den Start der Hardware und Software. Die **UX | Nexus Launcher** dient dabei als zentrale webbasierte Oberfläche, um alle Nodes, Sensoren und Algorithmen mit nur einem Klick hochzufahren.

### ⚡ Quickstart-Entscheidungsbaum ("Was starte ich wann?")

| Use-Case / Szenario | Benötigte Hardware | Empfohlene Start-Sequenz in Nexus | Erreichbare Web-Tools |
| :--- | :--- | :--- | :--- |
| **Reine Simulation / GUI-Test** | Nur PC (Keine Roboter-HW) | 1. `RUN DEV SETUP (Robot | Digital Twin)` (Vision, Blicksteuerung, VR abwählen, falls nicht gebraucht)<br>2. optional: Karte `UX \| Monitoring` | UX \| Control Interface (8081), UX \| Monitoring (8083) |
| **Gamepad Teleoperation** | xArm Lite 6 + Xbox Controller | 1. Roboter einschalten<br>2. `RUN DEV SETUP (Robot | Hardware)` | RViz2, UX \| Control Interface (8081) |
| **3D-Objekterkennung & Greifen** | xArm Lite 6 + ZED Mini | 1. `RUN DEV SETUP (Robot | Hardware)` mit angehakter Karte `Robot Vision Cameras Bringup` | RViz2, UX \| Control Interface (8081), Web-Video (8082) |
| **Blicksteuerung** | Tobii Glasses 3 + ArUco-Setup | 1. `RUN DEV SETUP (Robot | Hardware)` mit der Karte `Eyetracker - Gaze Control` (Real World oder UI Gaze)<br>oder `EXTRAS EXECS` → `RUN DEV + Gaze UI (ZED M) - Exocentric` / `(Rpi Cam) - Egocentric` | Gaze-Fenster, Live-Feedback |
| **Meta Quest 3 VR Teleop** | Meta Quest 3 + PC im selben WLAN | 1. `RUN DEV SETUP (Robot | Hardware)` mit angehakter Karte `VR Quest 3 Teleop` | WebXR (`https://<IP>:8443`) |

*`RUN DEV SETUP` ist das Start-Popup und – seit die vollständige Seite `/old_index.html` entfernt ist – die einzige Ansicht des UX | Nexus Launcher (siehe 7.3).*

---
<br>


### 7.1 Schritt 1: Hardware vorbereiten
1. **Roboter einschalten:** Schalte den UFactory xArm Lite 6 an und stelle sicher, dass der E-STOP-Schalter entriegelt ist.
2. **Controller verbinden:** Schalte den Xbox One Elite Series 2 Controller ein und prüfe die Verbindung (Bluetooth oder USB) mit dem Host-PC.


---
<br>


### 7.2 Schritt 2: System starten (UX | Nexus Launcher)
Normalerweise muss in der Robotik jedes Mal eine Vielzahl langer `ros2 run`- oder `ros2 launch`-Befehle in mehreren Terminals parallel ausgeführt werden, um die einzelnen Nodes zu starten. Genau um dieses Problem zu lösen, wurde die **UX | Nexus Launcher** entwickelt: Anstatt komplexe CLI-Befehle auswendig zu lernen, lassen sich alle benötigten Nodes und Launch-Files bequem per Klick direkt aus dem Browser heraus starten. Die Bringup-Sektionen: **AUTOMATED SYSTEM BRINGUP** (`RUN DEV SETUP (Robot | Digital Twin)` / `(Robot | Hardware)`, lokale Entwicklung an einem PC), **EXTRAS EXECS** (DEV + Gaze UI, Egocentric / Exocentric), **Start Multimodal Setup** (die Aktionen von DEV SETUP Robot | Digital Twin / Robot | Hardware als einzelne Karten) und **Client / Server Control Bringup** (verteilte Ausführung auf Bediener-PC und Roboter-PC). Die Hintergrund-Startsequenzen wurden stark optimiert: Die Backend-Nodes und MoveIt starten nun mit einer Sekunde Verzögerung dazwischen, während die ROS Bridge und Web UI als Letztes laden. Dies beugt WebSocket-Abbrüchen vor.

**Quick Launch (empfohlen):**
```bash
./ros2_nexus/ros2_nexus_web_start.sh
```
Das Skript prüft Flask, sourct ROS 2 Jazzy (über `tools/ros_env.sh`, samt `~/venv`) und den Workspace, startet das Nexus Web Backend (Flask, Port 8080), falls es noch nicht läuft, und öffnet den UX | Nexus Launcher: als rahmenloses WebKitGTK-Fenster (`ros2_nexus_popup_window.py`, zentriert, etwa 70 % × 95 % des Bildschirms; benötigt `gir1.2-webkit2-4.1`), sonst Chrome / Chromium im `--app`-Modus oder den Standardbrowser. Das Terminal offen lassen: Schließen des Nexus-Fensters beendet auch Backend und Terminal, Schließen des Terminals beendet das Backend. Stürzt das Backend ab, bleibt das Terminal mit dem Traceback offen.

**Startseite = Start-Popup:** `http://localhost:8080/` zeigt nur noch das Start-Popup (RUN DEV SETUP in drei Schritten ① Roboter › ② Komponenten › ③ Start mit Wahl Robot | Digital Twin / Robot | Hardware, siehe unten und 7.7). Im rahmenlosen Fenster wird das Fenster am Popup-Header verschoben, ein Doppelklick auf den Header maximiert es und das X des Popups beendet die App; in einem normalen Browser-Tab kommt das Popup nach dem Schließen (X, Cancel, Esc) wieder. Die Umgebung steht als eine Zeile unter dem Titel (User @ Host, IP, Domain, RMW, DDS-Scope, LAN-Traffic); **Details** oder der Pfeil rechts im Popup-Header öffnet die volle Netzwerkleiste (Netzwerk-Interface, Traffic-Verlaufsgrafik, Schalter DDS *Localhost only*, Scope mit Guide-Link); der Zustand wird im Browser gespeichert (Standard: eingeklappt).

**Roboter-Profile (Schritt ①):** Jeder Arm ist ein YAML in `src/robots/robot_profiles/profiles/<id>.yaml` (Paket `robot_profiles`): URDF/xacro, MoveIt-Planungsgruppe, Basis-/Flansch-/TCP-Frame, IK-Verfahren (`kdl`, `pick_ik`, `trac_ik`), Start-Launch je Modus, Home-Pose und Freigabe `safety.real`. Gelenke und Grenzen kommen immer aus dem URDF.
- **Profile:** xArm Lite 6 (Standard, einziges mit *Robot | Hardware frei*), xArm 5, xArm 7, ABB IRB 1100 (`src/robots/abb_irb1100_support`), Franka FR3 (`src/robots/franka_fr3_support`, Profil `franka_fr3.yaml`, braucht `franka_description`, dafür gibt es kein Jazzy-apt-Paket → aus dem Quellcode bauen; kein libfranka) – *nur Robot | Digital Twin*; UR5e, Kinova Gen3 – *Entwurf* (Pakete fehlen, *Installieren* kopiert den Befehl).
- **Abschnitt ① Roboter:** Karte je Profil mit Gelenken, Traglast, Reichweite und Freigabe-Badge; darunter die Prüfliste der markierten Karte (URDF-Kette, Gelenkgrenzen, Meshes, SRDF-Gruppe, IK-Stichproben), *Erneut prüfen* startet sie neu (`POST /api/robot/validate`). *Wählen* setzt das aktive Profil (`POST /api/robot/active`) – gesperrt, solange ein Stack läuft, `ROBOT_PROFILE` im Nexus-Backend gesetzt ist, bei *Entwurf*, fehlenden ROS-Paketen oder defektem Profil-YAML.
- **Aktives Profil:** Umgebungsvariable `ROBOT_PROFILE` → `config/robot.local.yaml` (`active: <id>`, je Rechner, nicht in Git, schreibt der UX | Nexus Launcher) → Standard `xarm_lite6`.
- **Start:** `ros2 launch robot_profiles robot_bringup.launch.py mode:=fake|real [robot_profile:=<id>]` bindet den Start-Launch des Profils ein; **Robot | Hardware** nur mit `safety.real: allowed` – sonst bricht der Launch ab, bevor etwas startet, und der UX | Nexus Launcher sperrt den Start zusätzlich im Backend.
- **Offline prüfen** (ohne laufenden Stack): `ros2 run robot_profiles validate_profile <id>` bzw. `python3 -m robot_profiles.validate --all [--json]`.

**Start über Terminal (nur Backend):**
```bash
cd ~/mk_dev/dev_ws
python3 ros2_nexus/ros2_nexus_web.py
# → Öffnet sich unter http://localhost:8080 (auch im LAN erreichbar, z.B. http://192.168.x.x:8080)
```
*Laufzeit-Anzeige: Jede Karte zeigt ihren Zustand (läuft / wartet / bereit / beendet mit Exit-Code), eine Log-Schublade pro Karte die letzten Ausgabezeilen (Filter WARN / ERROR, Datei öffnen, *Follow in terminal*; Logs in `~/.ros/nexus_logs`).*

**Alle ROS 2 Prozesse beenden:** Der Button **Kill Daemon** in der Popup-Toolbar führt nach einer Rückfrage `kill_ros2.sh` aus. Es beendet nur Prozesse des eigenen Benutzers mit derselben `ROS_DOMAIN_ID` wie das Nexus-Backend (Standard 66) – Test-Stacks anderer Domains bleiben unberührt. Es zählen nur echte `ros2 run`- / `ros2 launch`- / `rviz2`-Prozesse (Programm am Anfang der Kommandozeile): Shells von Claude Code oder VS Code, die über `~/.bashrc` ebenfalls in Domain 66 laufen und solche Befehle oft nur als Text enthalten, trifft es nie. Das Skript beendet stufenweise: zuerst SIGINT (wie Strg+C, damit Launch-Files ihre Nodes herunterfahren; wer SIGINT ignoriert, bekommt gleich SIGTERM), dann SIGTERM, Reste per SIGKILL - jede Stufe wartet bis zu 5 s auf `ros2 run`, `ros2 launch` und `rviz2`. Danach schließt es die Terminal-Wrapper der gestarteten Befehle und stoppt den ROS 2 Daemon dieser Domain (veraltete Graph-Infos); das Backend startet danach einen frischen Daemon mit derselben Umgebung wie die Terminals (`ros2 daemon stop` + `start`, Log-Eintrag *ROS 2 daemon restarted*). Anschließend lädt Nexus sich selbst neu. *Stop all & quit* startet keinen neuen Daemon. **Jeder Sequenzstart (EXECUTE)** startet den Daemon der Domain ebenfalls vor dem ersten Schritt neu, mit der *Localhost only*-Einstellung des Starts – `ros2 node list` / `ros2 topic list` in den Terminals zeigen nie veraltete Nodes eines vorherigen Starts (Log-Eintrag *ROS 2 daemon – restarted in n s*).

**Nexus sauber beenden:** Wird das Nexus-Fenster geschlossen (X im Popup, Alt+F4), während noch Starts laufen, fragt **Quit ROS 2 Nexus?** mit der Liste der laufenden Starts: *Stop all & quit* (wie Kill Daemon, danach endet das Backend) oder *Cancel* (Esc); läuft nichts, endet das Backend und das Fenster schließt sofort (`POST /api/quit`). Das Backend endet immer mit dem Fenster, auch wenn es schon vor dem Startskript lief; das Startskript wartet, bis es heruntergefahren ist. Zusätzlich beendet das Backend bei SIGTERM / SIGHUP / Strg+C seine eigenen Hintergrund-Starts (INT → TERM → KILL) – ein geschlossenes Fenster oder Terminal hinterlässt keine Waisen mehr, die beim nächsten Start Ports und ROS-Domain belegen.

**Ubuntu App Integration (1-Klick-Installer):** Sowohl die **UX | Nexus Launcher** als auch die **UX | Control Interface** können als native Ubuntu-Desktop-Anwendungen mit hochauflösenden Icons registriert werden. Der Nexus-Eintrag startet `ros2_nexus_web_start.sh` in einem Terminal (rahmenloses Fenster, siehe oben), der Eintrag des UX | Control Interface öffnet ein eigenes Chrome-`--app`-Profil. Führe dazu einfach das automatisierte Einrichtungs-Skript aus:
```bash
cd ~/mk_dev/dev_ws/ros2_nexus && bash install_app.sh
```
Dies konfiguriert automatisch die Pfade, kopiert die `.desktop`-Dateien nach `~/.local/share/applications/` und aktualisiert die Desktop-Datenbank. Anschließend können der UX | Nexus Launcher (Menüeintrag **„UX | Nexus Launcher"**) und das UX | Control Interface (Menüeintrag **„UX | Control Interface"**) direkt über das Aktivitäten-Menü von Ubuntu gestartet oder an das Ubuntu-Dock angeheftet werden.

---
<br>


### 7.3 Schritt 3: Module über die GUI aktivieren
Gestartet wird alles im Start-Popup (7.2, 7.7): Karten einer Sequenz anhaken und **EXECUTE** drücken oder eine einzelne Karte starten. Die frühere vollständige Seite `/old_index.html` mit Tab-Leiste und den Einzel-Buttons aller Sektionen wurde am 28.09.2026 entfernt – Nodes außerhalb der Sequenzen (z. B. Isaac Sim, das alte Dashboard) startet man im Terminal (Befehle in den jeweiligen Kapiteln).

1. **Start im Backend:** EXECUTE übergibt die ganze Sequenz ans Backend, das nach Infrastruktur-Schritten (MoveIt/Servo, rosbridge, Kameras + YOLO: Node `/virtual_object_detections` – läuft auch ohne angeschlossene/gewählte Kamera, ZED allein: `/zed/*`, VLA, Whisper / Voice Listener: Node `/whisper/inference`, UX | Monitoring: HTTP-Antwort auf seinem Port, UX | Compact Interface (früher „Touch Panel“): sein Kiosk-Fenster) auf deren Bereitschaft wartet statt auf feste Pausen. Eigene Regeln je Karte stehen in `launcher_config.json` als `"__ready": {"<Teil des Befehls>": {"nodes": ["/my_node"], "timeout": 60}}` (auch `node_re`, `http`, `proc`; `{}` schaltet die Prüfung ab) – sie gehen den eingebauten vor und werden bei jedem Sequenzstart gelesen. **Pflicht-Karten:** Vor dem Start prüft das Popup, was die aktiven Karten brauchen (VLA-M: MoveIt Servo/MoveGroup und UX | Control Interface, in der Betriebsart Robot | Hardware zusätzlich Kameras + YOLO; Voice Command Listener: Whisper; Grasp-Executor: Kameras; VR-Teleop: MoveIt Servo). Erfüllt ist das durch eine aktive Karte oder einen schon laufenden Start. Fehlt etwas, nennt eine gelbe Zeile über dem Footer die Karte mit Grund: *Add … & start* hakt die Karte(n) an und startet, *Start anyway* startet ohne, *Back* kehrt zurück. Eine Fortschrittszeile steht über dem Popup-Footer; die Sequenz läuft weiter, auch wenn das Fenster zugeht. Jede aktive Karte startet in einem eigenen Terminal; wird ein Terminal geschlossen, endet sein Launch sauber (wie Strg+C). Läuft ein Nexus-Launch noch ohne Terminal (Waise), beendet EXECUTE ihn und startet ihn neu in einem Terminal, statt ihn als „läuft schon“ zu überspringen.
2. **Laufzustand und Logs je Karte:** läuft / wartet / bereit / beendet mit Exit-Code; Log-Schublade mit Filter WARN / ERROR, *Datei öffnen*, *Follow in terminal* (`~/.ros/nexus_logs`) und **Restart** (`POST /api/run/<id>/restart`: beendet den Befehl wie Strg+C – SIGINT, dann SIGTERM/SIGKILL – und startet ihn mit demselben Befehl, Titel und Localhost-Wert neu; läuft er noch, fragt der Knopf erst nach, der zweite Klick bestätigt). **Fehler-Hinweis:** Das Backend zählt alle 15 s ERROR/FATAL/Traceback-Zeilen im Log jedes laufenden Starts; der Zustands-Chip zeigt dann ein rotes Badge `N ERROR` (Tooltip mit der letzten Zeile), die Konsole einen **LOG**-Eintrag und das UX | Compact Interface einen Toast (höchstens alle 5 min je Start). Endet ein Start mit einem Exit-Code außer 0 / Strg+C / Kill, erscheint ein Toast im Popup und im UX | Compact Interface. Logs sind begrenzt: Ein laufendes Log über 50 MB wird auf die letzten 20 MB gekürzt (Markerzeile oben, Warnung **LOG** in der Konsole; das UX | Compact Interface zeigt sie als Toast und in seinem Log), der Ordner bleibt unter 2 GB (älteste zuerst, nie Logs laufender Starts). Ändern über `NEXUS_LOG_FILE_MAX_MB` / `NEXUS_LOG_DIR_MAX_MB` (`0` = aus). Die ROS-eigenen Logs in `~/.ros/log` bleiben unberührt.
3. **Deep-Links:** `http://<host>:8080/#start-<begriff>` öffnet das Start-Popup in Schritt ② *Components* und umrandet die passende Karte 4 s lang (z. B. `#start-http_robot_control_ui`). Die UX | Monitoring nutzt das für ausgefallene Dienste (Knopf *Karte neu starten* in *UIs & Dienste*).
4. **Launch-Struktur & Parameter:** Die *CMD*-Ansicht jeder Karte zerlegt den Launch-Baum in Sub-Launches, Nodes und Parameter; Wert-Parameter lassen sich vor dem Start ändern (siehe 7.7).
5. **Beenden:** Eine einzelne Karte stoppt sanft (INT → TERM → KILL); **Kill Daemon** beendet alle ROS-2-Prozesse (7.2).
6. **Robot | Hardware / Robot | Digital Twin getrennt:** Die Linearachse gibt es nur in der Simulation. Das Backend startet einen Befehl (Robot | Hardware, `lite6_moveit_servo_realmove`, `lite6_moveit_realmove`, `lite6_driver`, MoveGroup mit `robot_ip:=`) nie mit `attach_to:=linear_axis_link` und blockiert einen Start (Robot | Hardware), solange noch ein Stack (Robot | Digital Twin, `lite6_moveit_servo_fake`, MoveGroup (Robot | Digital Twin), `fake_linear_axis`) läuft – und umgekehrt. Die Karte nennt den Grund (Stack + PID); zuerst den anderen Stack beenden. Ein Start (Robot | Hardware) wird auch abgelehnt, solange die virtuelle Objekt-Erkennung (Vision-Karte) noch läuft – sie behielte die Szene einer Twin-Sitzung; zuerst die Vision-Karte stoppen.
7. **Config-Sicherungen:** Vor jedem Speichern wird der bisherige Stand (`launcher_config.json` + Auswahlen dieses Rechners aus `launcher_state.json`) nach `~/.config/ros2_nexus/backups` kopiert (letzte 20) – nur bei geändertem Inhalt, höchstens alle 10 min, aber immer, wenn der neue Stand deutlich kleiner ist oder ganze Bereiche fehlen (typisch für versehentliches Überschreiben durch einen Test oder einen alten Tab). Test-Instanzen mit `NEXUS_CONFIG` sichern neben ihre Kopie. Im Start-Popup öffnet **Tools › Backups** (Dropdown in der Werkzeugleiste) die Liste zwischen Kopf und Karten: Zeit, Alter, Anzahl Bereiche und Größe, neueste zuerst; *Restore* fragt in der Zeile nach (Esc = Abbrechen) und lädt danach die Seite neu (nur am Nexus-PC selbst – anderswo ist der Knopf gesperrt und sagt per Tooltip warum). Per Kommandozeile: Liste `curl http://localhost:8080/api/config/backups`; wiederherstellen (nur lokal, sichert vorher den aktuellen Stand): `curl -X POST -H 'Content-Type: application/json' -d '{"name": "launcher_config_<datum>.json"}' http://localhost:8080/api/config/restore`, danach UX | Nexus Launcher und UX | Compact Interface neu laden – ein offener Tab schreibt sonst seinen alten Stand zurück.
8. **Schalter Terminals:** Der Schalter *Terminals* rechts in der Zeile *Components* schaltet die Terminal-Fenster bei Execute an oder aus (global für alle Popups, Sequenzen und das UX | Compact Interface; gespeichert in `~/.config/ros2_nexus/settings.json`, API `GET/POST /api/settings` `{"open_terminals": false}`). Aus: Karten im Modus `ros` starten ohne gnome-terminal mit derselben ROS-Umgebung (Domain, RMW, Localhost only, `install/setup.bash`); Ausgabe nur in der Log-Schublade (`~/.ros/nexus_logs`, *Follow in terminal* zeigt sie live), Beenden über *Stop* / *Restart* / *Kill all ROS 2* statt Strg+C. Interaktive Befehle (Modus `interactive`) öffnen immer ihr Terminal; Browserfenster sind nicht betroffen. Der Schalter wirkt ab dem nächsten Start; *Restart* entscheidet neu.

---
<br>


### 7.4 Netzwerk- & Port-Architektur

<p align="center"><img src="../img/diagrams/network_ports.svg" width="100%" alt="Netzwerk- und Port-Architektur"></p>

*Netzwerk- und Port-Architektur · Quelle: `tools/make_diagrams.py`*

**Ports an einer Stelle:** Alle Ports stehen in `config/network.yaml` unter `ports:` (`nexus`, `robot_control_ui`, `web_video`, `monitoring`, `cocktail_tablet`, `vr_https`, `rosbridge`, `rosbridge_ssl`, `rosbridge_local`). Die UX | Nexus Launcher (`NEXUS_PORT` hat weiter Vorrang), die Launch-Dateien des UX | Control Interface (Webserver, rosbridge, Video-Server), des UX | Monitoring und der VR-Teleoperation lesen sie über `dev_ws_network.port()`; der Server des UX | Control Interface und das UX | Compact Interface setzen sie als `window.DEV_WS_PORTS` in die Seite, daraus bauen die Browser ihre rosbridge-URL und Links (`/api/network` liefert `ports` ebenfalls). Fehlt ein Eintrag, gilt der Standard unten. `tools/check_ports.py` (CI und pre-commit) prüft, dass jeder Port gültig und nur einmal vergeben ist und kein JavaScript eine `ws(s)://`-URL mit festem Port baut. Nach einer Änderung: betroffene Karten neu starten, Firewall prüfen (`tools/firewall_setup.sh`); Hinweistexte und diese Doku nennen weiter die Standardports.


Um das komplette System mit beiden Web-Oberflächen (Nexus und Dashboard) zu nutzen, laufen im Hintergrund mehrere Server auf separaten Ports:

<details>
<summary><b>🔽 Tabelle anzeigen</b> · 12 Ports · 8080 · 8081 · 8082 · 8083 · 8086 · 8443 · 8554 · 9090 · 9091 · 9092 · xArm · DDS</summary>

| Port | Protokoll | Dienst / Komponente | Verwendung / Zweck |
| :--- | :--- | :--- | :--- |
| **`8080`** | HTTP (Flask) | **UX \| Nexus Launcher** (Backend) | *Zentraler Prozess-Starter & Web-Konsole.* |
| **`8081`** | HTTP | **UX \| Control Interface** | *Eigenständige Web App für Remote-Robotersteuerung.* |
| **`8082`** | HTTP / MJPEG | **Web Video Server** | *Videostreaming von Kamera- und RViz-Window-Feeds.* |
| **`8083`** | HTTP | **UX \| Monitoring** | *System, ROS-2-Graph, Roboter-Nutzung, Sessions & Evaluierung.* |
| **`8086`** | HTTP | **UX \| Cocktail Tablet** (`src/web_ui/cocktail_tablet`) | *Teil der Szene Bar – cocktail mixer: Touch-Oberfläche für ein Tablet im LAN; sendet Cocktail-Befehle (`/vla/skill`) und Abbruch (`/vla/abort`) an `vla_bridge` nach Freigabe am Roboter-PC; E-STOP (`/ui/emergency_stop_topic`) geht aus jeder Sitzung.* |
| **`8443`** | HTTPS | **WebXR VR Server** | *Meta Quest 3 3D-Browseroberfläche.* |
| **`8554`** | RTSP | **Tobii Glasses 3 Stream** | *Video- & JSON-Gaze-Daten (WLAN `192.168.75.xxx`, Ethernet `192.168.100.xxx`).* |
| **`9090`** | WS (WebSocket) | **ROSBridge Server** | *Telemetrie & Service-Bridge für Web-UIs.* |
| **`9091`** | WSS (Secure WS)| **ROSBridge Secure** | *Verschlüsselte WebSocket-Verbindung für WebXR.* |
| **`9092`** | WS (WebSocket) | **ROSBridge Local** | *Gebunden an `127.0.0.1`: Seiten am Roboter-PC, volle Whitelist (`rosbridge:`).* |
| **`502 / 7000`** | TCP/IP | **xArm Lite 6 Controller** | *Modbus TCP & Hardware-Steuerungsschnittstelle.* |
| **`23900+`** | UDP | **CycloneDDS Discovery** | *Discovery & Datenaustausch im lokalen Subnetz. Leitet sich aus der Domain ab: `7400 + 250 x ROS_DOMAIN_ID`, bei `ROS_DOMAIN_ID=66` also 23900 (Discovery) und 23910+ (Unicast).* |

</details>

**Netzwerk-Adressen (`config/network.yaml`):** eine Datei für die Roboter-IP (Robot | Hardware), die IP-Kameras und die Tobii-Brille – gelesen von Nodes, Web-UIs und dem UX | Nexus Launcher über das Paket `dev_ws_network` (`net_get('ip_cams.cam1')`). Umgebungsvariablen wie `TOBII_IP` oder `QUEST_IP` haben weiter Vorrang; nach einer Änderung die betroffenen Nodes und Server neu starten (kein Build nötig). **Tobii:** Die Adresse hängt davon ab, wie die Brille verbunden ist – `tobii.connection: auto` (Standard) nimmt `wlan_ip` (192.168.75.xxx, eigenes WLAN der Brille) oder `lan_ip` (192.168.100.xxx, Ethernet), je nachdem in welchem Netz dieser PC gerade ist; `wlan` / `lan` legen sie fest. Ein in der Nexus-Gaze-Karte gespeichertes `tobii_ip` hat noch Vorrang (TODOS N17).

> **Warum diese strikte Trennung?** Die Ports 8081 und 9090 dienen grundverschiedenen Zwecken. Port 8081 (HTTP) fungiert als Standard-Webserver, um die Oberfläche auszuliefern. Port 9090 (WebSocket via `rosbridge`) ist ein hochspezialisierter Daten-Broker, der ausschließlich Live-Telemetrie streamt und keine Webseiten bereitstellen kann. Port 8080 (Flask) verarbeitet die Logik des Nexus Web Backends völlig unabhängig von ROS.

#### 7.4.1 Nexus Web Backend Architektur

<p align="center"><img src="../img/diagrams/nexus_backend.svg" width="100%" alt="Backend des UX | Nexus Launcher"></p>

*Backend des UX | Nexus Launcher · Quelle: `tools/make_diagrams.py`*

Die UX | Nexus Launcher (Port 8080) fungiert als zentraler Befehls-Orchestrator. Sie basiert auf einem Flask (Python) Backend und arbeitet völlig unabhängig vom ROS 2 Netzwerk. Ihre Hauptfunktion besteht darin, Klicks aus der Web-Oberfläche zu interpretieren und native Betriebssystem-Unterprozesse (wie `gnome-terminal -- ros2 launch ...`) zu starten. Da es direkt mit dem Host-Betriebssystem interagiert, um Terminal-Instanzen und Prozess-IDs zu verwalten, muss es nativ auf dem Host-Rechner laufen.

#### 7.4.2 Dashboard & Control Web UI Architektur

> **Nativer ROS 2 Server vs. Statischer Python Webserver:**
> - **Nativer ROS 2 Server (`ros2 run web_video_server ...`):** Dies ist ein nativer C++ ROS 2 Node. Er muss sich tief in das ROS-Netzwerk einklinken (Abonnieren von Topics via `image_transport`), um rohe Kamerabilder zu empfangen, diese in Echtzeit zu komprimieren (z. B. als MJPEG-Stream) und anschließend über HTTP auszuliefern. Da er ROS-Nachrichten direkt im Backend verarbeiten muss, wird er nativ als regulärer ROS 2 Node gestartet.
> - **Statischer Python File-Server (`server.py` für 8081):** Im Gegensatz dazu ist das UX | Control Interface (`http_robot_control_ui_p8081`) eine reine Frontend-Webanwendung (HTML, CSS, JS). Das Python-Backend spricht hier *überhaupt kein ROS*; es ist ein extrem leichtgewichtiger, "dummer" Server, der lediglich den Ordner bereitstellt, damit ein Browser die Dateien abrufen kann. Die eigentliche ROS-Kommunikation findet ausschließlich *im Browser des Clients* (über JavaScript und `roslibjs`) via WebSocket auf Port 9090 statt. Diese Trennung hält das Backend schlank, ohne dass komplexe ROS-Abhängigkeiten für das einfache Hosting benötigt werden.


---
<br>


### 7.5 Remote Control (Server-/Client Kommunikation)

Der Roboter-PC ist der **Server**: Dort laufen ROS 2, der Arm und der UX | Nexus Launcher; die Karte *UX | Control Interface, WebSocket & Video Server* startet zusätzlich rosbridge, den Webserver und den `remote_control_watchdog`. **Clients** sind Browser auf Laptop, Tablet oder Quest 3 – ohne Installation. Einrichtung, Firewall-Regeln, das Remote-Control-Panel und Fehlerbilder erklärt das [Handbuch](../operate_manual.html) (Kapitel *Server/Client-Steuerung*) Schritt für Schritt.

| Client | URL | Steuerung übernehmen |
|---|---|---|
| Roboter-PC selbst | App-Fenster `127.0.0.2:8081` (öffnet beim Start) | Hält nach dem Start die Steuerung; Gamepad über `joy_node` |
| Laptop / Tablet, Maus oder Touch | `http://<Server-IP>:8081` | *Request control* (oder der erste Bewegungsversuch) → Server gibt frei |
| Laptop mit Gamepad | `https://<Server-IP>:8443` – die Gamepad-API gibt es im Browser nur über HTTPS; die Karte *VR Quest 3 Teleop* stellt 8443/9091 bereit | Take control → Robot | Hardware: *Enable Gamepad* → Haken *Remote gamepad* |
| Tablet als Bedienpanel (App) | `https://<Server-IP>:8443` → Browser-Menü *Zum Startbildschirm hinzufügen* / *App installieren* | Wie Laptop: *Request control*; startet als App im Vollbild, der Bildschirm bleibt an (nur über HTTPS, Zertifikat des Servers auf dem Tablet als vertrauenswürdig installieren) |
| Quest 3 (VR) | `https://<Server-IP>:8443` (USB: `https://localhost:8443`) | VR-Bewegungen laufen durch dieselbe Sperre wie UI-Buttons |
| Zweiter PC mit ROS | Nexus-Sequenz *client*, UI-Karte mit `connect_to:=<Server-IP>` | Eigene RViz- / `joy_node`- / Sprach-Nodes per DDS (siehe unten) |

<img src="../img/rcu_remote.png" width="340" alt="UX | Control Interface – Bereich Remote Teleop, Remote Control">

*Client-Seite im UX | Control Interface (Bereich **Remote Teleop › Remote Control**): Modus-Chip Robot | Digital Twin und Standort *This PC (server)*, Besitzer *Server (you)* mit **Release control**, Remote-Gamepad mit Max. Tempo, verbundene Clients und die Adressen fürs Heimnetz (Control UI 8081, VR/HTTPS 8443, Touch UI 8080/touch).*

**Regeln, die der Watchdog auf dem Server durchsetzt:**
- **Ein Besitzer:** Genau ein Client hat die Steuerung, alle anderen sind Zuschauer (Bewegen gesperrt, E-STOP geht immer). Der Besitzer drückt *Release*, andere Clients *Request control*; nur der Server-PC kann direkt *Take over* (mit Bestätigung).
- **Freigabe am Server:** Jeder Client außer dem Roboter-PC selbst braucht eine Freigabe. Seine Anfrage öffnet im UX | Control Interface auf dem Roboter-PC ein Popup **Allow / Deny**; unbeantwortete Anfragen verfallen nach 60 s. Das UX | Compact Interface (`/touch`) fragt genauso an.
- **Heartbeat:** Tab zu oder WLAN weg stoppt das Remote-Gamepad sofort (Timeout Robot | Digital Twin 1,0 s, Robot | Hardware 0,4 s); die Steuerung ist nach 10 s wieder frei.
- **Grenzen (Robot | Hardware):** Maximal 50 % Tempo (Robot | Digital Twin 100 %) und mit `real_require_arm` eine ausdrückliche Freigabe *Enable Gamepad*, die nach 60 s ohne Eingabe und bei jedem Moduswechsel verfällt. Die Werte stehen im UX | Nexus Launcher (Kartenparameter *Remote Access* / *Remote Safety*) und gelten nach einem Neustart der Karte.
- **Befehlsweg:** Browser-Gamepad → `/remote/joy` → Watchdog (Besitz, Heartbeat, Freigabe, Tempo-Limit) → `/joy` → `teleop_pre_collision_checker` → MoveIt Servo – derselbe Weg wie beim lokalen Gamepad. Am Boden nimmt die Prüfung nur den Abwärtsanteil weg (rechter Trigger nie stärker als der linke) – beide Trigger gedrückt heben den Arm nicht an.
- **Jogging (Twist-Gate):** Kartesisches und Gelenk-Jogging des UX | Control Interface, des UX | Compact Interface, des VR-Nodes, des Leap-Motion-2-Nodes (`leap_hand_teleop`) und der Blicksteuerung (`gaze_*_tobii_glasses`, eigener Client, Art `gaze`) gehen an `/remote/twist` / `/remote/joint_jog` (JSON mit Client-id); der Watchdog leitet nur für den Besitzer der Steuerung (bzw. den verifizierten Server-PC, solange er hält) an `/servo_server/delta_twist_cmds` / `delta_joint_cmds` weiter, bei frischem Heartbeat (≤ 1 s) und ohne verriegelten E-STOP. Bodensperre wie im Browser: Abwärtsfahrt wird vor dem *Z Collision Level* gebremst (`/ui/ground_collision_level`, aus mit `/ui/moveit_collision_ground_enabled` = false), ohne aktuelle TCP-Position (`/ui/eef_position`, ≤ 1 s) bleibt abwärts gesperrt. Jogging entfernter Clients läuft höchstens mit dem Tempo-Limit des Modus; bleiben die Befehle aus, folgt ein Null-Befehl. Ohne Watchdog gibt es kein Jogging im Browser.
- **Server-Token:** Ob ein Client der Server-PC ist, entscheidet nicht mehr das selbst gemeldete Flag `local`. Der Watchdog legt beim Start ein Geheimnis in `~/.ros/remote_control/server_token_d<ROS_DOMAIN_ID>` (Rechte 0600) ab; `server.py` (8081) gibt es in `/api/remote_info` nur an Aufrufer von 127.x. Die UI signiert damit Heartbeat und Anfragen (HMAC-SHA256 über `id|action|target|ts`, höchstens 5 s alt, `ts` steigend); das Geheimnis selbst geht nie über rosbridge. Erkennt der Watchdog einen Tab nicht als Server, steht ein Hinweis im Log der UI (Seite neu laden).
- **E-STOP quittieren:** Browser rufen `/ui/reset_emergency_stop` nicht mehr selbst auf, sondern senden `action: reset_estop` auf `/remote/control_request`. Der Watchdog ruft den Service nur für den verifizierten Server-PC auf (UX | Control Interface am Roboter-PC, Roboter in Sicht) – nicht für entfernte Clients, auch nicht mit Steuerung (LAN, VR-Brille, UX | Compact Interface); die Antwort steht in `control_state.results`. Nach dem Quittieren fährt ein beim E-STOP gehaltener Stick nicht los: das Gamepad (entfernt und lokaler `joy_node`) geht erst nach 0,3 s in Ruhelage wieder durch. Watchdog, `teleop_pre_collision_checker`, VR-Node und `vla_bridge` hören zusätzlich auf `/ui/emergency_stop_topic` und verriegeln sofort selbst – auch wenn der Motion Handler hängt; frei erst nach dem Quittieren (`/ui/emergency_stop_active` true → false). Ein `false` ohne vorheriges `true` (Neustart eines hängenden Motion Handlers) gibt nicht frei: Watchdog, Kollisionsvorprüfung und VR-Node senden den E-STOP neu (bis 5×, 1 Hz), bis der neue Motion Handler verriegelt – die UI zeigt verriegelt, Quittieren wie immer; verriegelt er nicht, E-STOP erneut drücken und quittieren. Der Motion Handler merkt sich einen verriegelten E-STOP über einen Neustart (Datei `~/.ros/estop_latched_domain<ROS_DOMAIN_ID>` bzw. `$ROS_HOME/…`, beim Quittieren gelöscht): er startet verriegelt und ohne Home-Pose. Das UX | Compact Interface hat keinen Quittier-Knopf, es zeigt den Hinweis, den E-STOP am Server-PC zu quittieren.
- **Mobile Basis (Robot | Digital Twin):** `mobile_base_bridge` stoppt beim E-STOP sofort. Ein neuer Druck wird über `/ui/emergency_stop` erneut verriegelt; alte Serviceantworten werden verworfen. Ein verspätetes `/ui/emergency_stop_active` = `false` gibt die Basis nicht direkt frei: Sie prüft den aktuellen Handler-Zustand über den nur lesenden Trigger-Service `/ui/emergency_stop_status` (`success: true`, `message: latched` oder `clear`). Ohne Bestätigung bleibt sie gesperrt; nach dem Quittieren ist ein neuer Fahrbefehl nötig. Der Status-Service ist nicht für Browser freigegeben.
- **Grenze:** rosbridge kennt keine Client-Identität; der Watchdog behandelt die Client-id als Geheimnis des Clients (siehe *Control-Lock serverseitig*). Wer unverschlüsselten Verkehr auf Port 9090 mitschneidet oder DDS im LAN erreicht, sieht die volle id trotzdem – gegen gezielte Angreifer schützt die Firewall (unten).

> [!CAUTION]
> **Nur im Heimnetz.** rosbridge (9090/9091) filtert keine IP-Adressen – `tools/firewall_setup.sh --apply` lässt nur das Heimnetz sowie die Roboter-/Tobii-/IP-Kamera-Netze aus `config/network.yaml` herein (ohne Option erst anzeigen, rückgängig mit `--undo`; nach einem Netzwechsel erneut `--apply`). Keine Portweiterleitung im Router, und am echten Arm bleibt immer jemand in Reichweite des Hardware-E-STOP.
>
> **rosbridge-Whitelist** (`rosbridge:` in `config/network.yaml`): Browser dürfen nur die einzeln gelisteten Topics senden (kein Glob `/ui/*`/`/remote/*`, also keine Zustands-Topics der Nodes wie `/ui/emergency_stop_active` oder `/remote/control_state`), die gelisteten `/ui/…`-Services einzeln aufrufen und über rosapi drei Parameter lesen/setzen; keine Actions, kein `/joy` (läuft über `/remote/joy` → Watchdog), kein `/servo_server/delta_*_cmds` (Jogging läuft über `/remote/twist` → Twist-Gate), kein `/ui/reset_emergency_stop` (läuft über den Watchdog). Abonnieren bleibt frei. Abgelehntes steht im rosbridge-Log als `No match found for …`; ein neues Browser-Topic/-Service dort ergänzen (rosbridge neu starten). Kosten: eine Glob-Prüfung je Nachricht, gemessen unter 1 % eines CPU-Kerns bei 600 Nachrichten/s. rosapi läuft als `http_robot_control_ui_p8081/rosapi_node` (Original plus Korrektur: ein nicht freigegebener Parameter liefert den Standardwert, statt rosapi abstürzen zu lassen).
>
> **Control-Lock serverseitig**: rosbridge weiß nicht, wer aufruft, und eine Client-id lässt sich nachahmen. Sicher ist nur der Netzweg. Deshalb gibt es zwei Whitelists. Die volle Liste (`rosbridge:`) gilt nur für `rosbridge_local` (Port 9092, gebunden an `127.0.0.1`), die die Seiten am Roboter-PC nutzen (`http://127.0.0.1:8081`, UX | Compact Interface am Roboter-PC). Über das Netz geöffnete Seiten (Laptop, Tablet) nutzen 9090, die Quest nutzt 9091. Beide bekommen die kleinere Liste `rosbridge.remote`. Damit können entfernte Clients nur Jogging, Gamepad und VR-Teleoperation nutzen, jeweils über den Watchdog, der den Control-Lock prüft. Außerdem können sie stoppen (E-STOP, Halt, `/vla/abort`). MoveTo, Home-Pose, VLA, Greifer-Knöpfe, Tempo und Änderungen an Kollision, Szene oder TF gehen dort nicht (die Quest schaltet den Greifer weiter über die VR-Teleoperation, mit Lock-Prüfung). **Ausnahme mit eigenem Tor:** das UX | Cocktail Tablet (Port 8086, `src/web_ui/cocktail_tablet`) spricht schlicht HTTP mit seinem eigenen Node, der `/vla/skill` (Cocktail-Befehle) und `/vla/abort` erst nach Freigabe (Allow / Deny) im UX | Control Interface am Roboter-PC sendet (der E-STOP geht aus jeder Sitzung); es nutzt diese Whitelists nicht (`remote:` in `config/network.yaml`). **Client-id als Geheimnis:** Der Watchdog kennt Clients nur an ihrer id. `/remote/control_state` zeigt deshalb nur Kurz-ids (erste 8 Zeichen) und den SHA-256 der vollen id (prüfen VR-Node und Blicksteuerung). Auf 9090/9091 lassen sich die Topics mit der vollen id (von Clients gesendete `/remote/*`, `/vr_teleop/controller_data`, `/ui/interaction_events`) nicht abonnieren (`topics_sub_glob`, gebaut aus `rosbridge.remote.topics_pub` ohne `topics_sub_shared`). Weil rosbridge die Muster am Rohtext prüft und rclpy relative Namen, `~` und `{ns}` erst danach auflöst, starten alle drei Bridges über `rosbridge_guard.py` (`rosbridge_remote` für 9090/9091, `rosbridge_local` für 9092): Sie nehmen nur absolute, schlichte Topic-Namen an (`/[A-Za-z0-9_/]+`). ids unter 32 Zeichen und neue ids mit schon vergebener Kurz-id ignoriert der Watchdog (ein signierter Server-Heartbeat verdrängt einen solchen Besetzer); fällt ein Client nach 15 s aus der Liste, bleibt seine Kurz-id 10 min für ihn reserviert, nur dieselbe volle id bekommt sie zurück; das UX | Monitoring speichert nur Kurz-ids. **Origin-Prüfung:** `rosbridge_local` (9092) nimmt nur Seiten von `127.x`/`localhost` auf den Ports 8081, 8080 und 8443 an (Programme ohne `Origin`-Header bleiben erlaubt). Eine fremde Webseite im Browser am Roboter-PC erreicht die volle Liste damit nicht. Ohne `dev_ws_network` brechen beide Launch-Dateien ab, statt rosbridge ohne Whitelist zu starten. UX | Control Interface und UX | Compact Interface sperren diese Knöpfe dort mit einer Meldung (`ROS_LOCAL` in `js/ros.js`), weil rosbridge abgelehnte Service-Aufrufe nicht beantwortet.

#### Zweiter PC mit ROS: Vorbereitung auf beiden Rechnern
Der ROS 2 DDS-Traffic muss zwingend für das Netzwerk freigegeben werden. Ist in der `~/.bashrc` standardmäßig der Wert `ROS_LOCALHOST_ONLY=1` gesetzt, werden sich Host und Client **niemals** finden.
In **jedem** verwendeten Terminal muss vorab folgendes ausgeführt werden:
```bash
export ROS_DOMAIN_ID=66
export RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
export ROS_LOCALHOST_ONLY=0
source ~/mk_dev/dev_ws/install/setup.bash
```


### 7.6 DDS Multicast Storm Prevention & Loopback Discovery (Kritisch)
> [!CAUTION]
> **Internet-Abbrüche & Netzwerk-Überlastung:** Standardmäßig verwenden ROS 2 DDS-Implementierungen "UDP Multicast", wodurch alle Daten in das gesamte lokale Netzwerk (LAN/WLAN) gefunkt werden. Wenn die ZED-Kamera und YOLO gestartet werden, überflutet dies das Netzwerk mit Gigabit-Mengen an UDP-Paketen. **Das führt meist dazu, dass der Router abstürzt oder die Internetverbindung des PCs sofort getrennt wird.**
>
> Um das zu verhindern und die Systemleistung zu steigern (sofern man **nicht** die Remote Control aus 7.5 nutzt!), **muss** der ROS 2 Datenverkehr auf den eigenen PC (Localhost) beschränkt werden:
> ```bash
> echo "export ROS_LOCALHOST_ONLY=1" >> ~/.bashrc
> source ~/.bashrc
> ```
>
> **Loopback Discovery Fehler:** Das Setzen von `ROS_LOCALHOST_ONLY=1` zwingt den Traffic auf das interne Loopback-Interface (`lo`). **Allerdings deaktiviert Ubuntu nach jedem Neustart standardmäßig die Multicast-Fähigkeit auf diesem Interface**. Das führt dazu, dass CycloneDDS mit `Failed to find a free participant index` abstürzt, da sich Nodes intern nicht finden.

Um dieses Problem dauerhaft zu beheben, richte folgenden Systemd-Dienst ein, der Multicast auf dem `lo`-Interface beim Booten aktiviert:

```bash
# 1. Die Datei sauber anlegen
sudo bash -c 'cat > /etc/systemd/system/lo-multicast.service <<EOF
[Unit]
Description=Enable Multicast on Loopback interface for ROS 2
After=network.target

[Service]
Type=oneshot
ExecStart=/sbin/ip link set lo multicast on

[Install]
WantedBy=multi-user.target
EOF'

# 2. Systemd neuladen, Dienst aktivieren und sofort starten
sudo systemctl daemon-reload
sudo systemctl enable lo-multicast.service
sudo systemctl start lo-multicast.service
```

**Alternative ohne `sudo` (`ros2_nexus/cyclonedds.xml`):** Wo sich Multicast auf `lo` nicht aktivieren lässt, kann stattdessen das Participant-Limit selbst angehoben werden. Ohne Multicast fällt CycloneDDS auf Unicast-Discovery zurück, wo `MaxAutoParticipantIndex` (Standard 9) eine Domain auf rund acht Participants deckelt - allein der xArm-Servo-Launch bringt zwölf Nodes mit, weshalb alles danach Gestartete stirbt. `ros2_nexus/cyclonedds.xml` hebt diese Grenze an, und der UX | Nexus Launcher exportiert `CYCLONEDDS_URI` automatisch dafür (die generierten Skripte sourcen zwar `~/.bashrc`, die kehrt in nicht-interaktiven Shells aber sofort zurück, sodass die Variable nie ankäme). Für normale Terminals gehört das in die `~/.bashrc` - am besten ganz oben, zu den übrigen ROS-Variablen:

```bash
[ -f "$HOME/mk_dev/dev_ws/ros2_nexus/cyclonedds.xml" ] && \
    export CYCLONEDDS_URI="file://$HOME/mk_dev/dev_ws/ros2_nexus/cyclonedds.xml"
```

> Das hebt lediglich ein Limit an und stellt kein Multicast wieder her. Der systemd-Dienst oben bleibt die bessere Lösung; die Config ist für Rechner ohne Root-Zugriff gedacht.

---
<br>


### 7.7 Launcher-Konfiguration (`launcher_config.json`)

Die Buttons, Kategorien und Befehle im UX | Nexus Launcher sind vollständig anpassbar.

**Interaktives Drag & Drop:** Das Nexus-Interface verfügt über ein hochgradig responsives, permanentes 3-Spalten-Drag-&-Drop-System. Einzelne Aktions-Buttons können innerhalb ihrer Sektionen frei angeordnet werden. Komplette Kategorie-Sektionen lassen sich nahtlos über drei vertikale Spalten verteilen. Layout-Änderungen werden sofort im Backend gespeichert.

**Hierarchische Launch-Inspektion:** Jeder Action Button im UX | Nexus Launcher verfügt über einen interaktiven [CMD]-Indikator. Ein Klick darauf öffnet ein detailliertes Modal, welches die exakte hierarchische Struktur des auszuführenden Launch-Files visuell aufschlüsselt. Dies spiegelt tief verschachtelte Sub-Launches und individuelle Nodes (wie z.B. `ros2_control_node`, `spawner`, `robot_state_publisher`) präzise wider. Eine globale 'Select All'-Checkbox ermöglicht das schnelle Umschalten aller Hauptkomponenten der Sequenz. Dynamische Launch-Argumente werden direkt als interaktive Checkboxen neben den entsprechenden Launch-Dateien eingeblendet, wodurch die Parameterisierung zur Laufzeit intuitiv gesteuert werden kann. **Darüber hinaus unterstützen die Action Cards innerhalb dieser Popups permanentes Drag-and-Drop, um die Ausführungsreihenfolge individuell anzupassen. Standardmäßig sind alle Aktionen aktiv (`active: true`). Jede getroffene Checkbox-Auswahl (sowohl Hauptaktionen als auch Parameter-Chips wie YOLO-Modell oder Hardware-Toggle) wird automatisch und persistent pro Karte in `localStorage` und `launcher_config.json` gespeichert und bei jedem erneuten Öffnen des Popups oder nach einem Seiten-Reload exakt wiederhergestellt.** Launch-Argumente mit Standard `true` werden abgewählt ausdrücklich als `:=false` angehängt (`rviz:=true`), sonst gälte weiter der Launch-Standard. Die **Speech-Control**-Karte zeigt statt Parameter-Chips einen Schiebeschalter **Whisper CPU | GPU**: Ein Klick auf die Leiste schaltet um, ein Klick direkt auf „CPU" oder „GPU" wählt gezielt diese Seite, und per Tastatur bedienen ihn Pfeiltasten, Leertaste oder Enter. Der Start hängt immer `use_gpu:=true` oder `use_gpu:=false` an (die CPU-Mode-Karte startet auf CPU, jede Karte merkt sich ihre eigene Wahl). Das wirkungslose Argument `silero_vad_use_cuda` wird nicht mehr angeboten.

**Karten-Hinweise (i):** Rechts neben dem Titel jeder Karte sitzt ein **(i)**-Knopf. Hover (oder Tastaturfokus) zeigt ein Popup mit kurzen Hinweisen zur Karte – z. B. welche URL zu öffnen ist, was Robot | Hardware / Robot | Digital Twin bedeutet, wie viele Parameter es gibt. Karten mit Ports zeigen zusätzlich die Firewall-Freigabe fürs Heimnetz; ein Klick auf **(i)** kopiert den `ufw`-Befehl. Die Texte stehen in `CARD_HINTS` in `ros2_nexus/js/card_hints.js`; Karten ohne Eintrag bekommen allgemeine Hinweise aus ihrem Befehl.

**Zoom:** − / + im Popup-Footer (oder Strg + / Strg − / Strg 0) skalieren die ganze App – Kopf, Liste, Details und Fußleiste – in 10-%-Schritten von 70 bis 150 % (im Browser gespeichert); das Fenster behält seine Größe, ein Klick auf die Prozentzahl setzt auf 100 % zurück.

**Sequenz-Popups (RUN DEV / SERVER / CLIENT SETUP):**
- **Cockpit** (DEV und SERVER, eine Fläche mit drei Spalten): **links** die Robot-Karte (Roboter-Profil, siehe 7.2; *Roboter wechseln* öffnet die großen Karten als eigene Ansicht, *Zurück zum Cockpit* kehrt zurück) und *Letzter Start*; **Mitte** die Komponenten als Kacheln mit Haken, Knotenzahl und Hardware-Badges (z. B. Xbox Elite Series 2, Stereolabs ZED Mini, Meta Quest 3, Leap Motion 2), *Alle* / *Keine*, die **Startprofile** (Chips *Letzter Start* und eigene Profile; *Als Profil speichern* legt die aktuelle Auswahl unter einem Namen ab, das × löscht sie) und die *Startreihenfolge*; der Pfeil an einer Zeile zeigt Details, Parameter und Launch-Struktur der Karte; **rechts** *Prüfung vor dem Start* (läuft beim Öffnen einmal von selbst) und *Läuft* (gestartete Komponenten mit Zustand). Im Kopf wählt der Umschalter **Robot | Digital Twin** oder **Robot | Hardware** (nur bei Profil-Freigabe, fragt vor jedem Start nach), die Menüs **Extras** (Server anderer Projekte) und **Tools** (Backups, Neu laden, Theme, Zoom, Kill Daemon); **EXECUTE** steht im Fuß.
- **Liste + Details:** links eine kompakte Liste aller Karten, jede Kategorie als eigener Block (Häkchen = mit EXECUTE starten, Titel, Node-Zahl bzw. Laufzustand wie *Running*, *Waiting for …*, *Exited · code 1*; die Launch-Datei steht im Tooltip), rechts die markierte Karte mit allem (Parameter, Launch-Struktur, Config-Dateien, Befehl, Log). Auswahl per Klick oder Pfeiltasten ↑ ↓ / Pos1 / Ende, gemerkt je Popup im Browser. Klick auf einen Kategorie-Block hakt ihn an / ab (und zeigt seine Karte); Ziehen des Blocks (ab 3 px Bewegung) ändert die Reihenfolge, alternativ Griff ⋮⋮ fokussieren und ↑ ↓ drücken (gespeichert wie bisher; die Liste ist immer sortierbar, der Schalter *Layout locked* ist in dieser Ansicht ausgeblendet). Die Launch-Struktur zeigt je Eintrag Typ-Badge + Name, darunter die Beschreibung; Sub-Launches klappen über ihren Pfeil ein. Suche, Filter *All / Active / Inactive*, *Select all* und Deep-Links `#start-<begriff>` wirken auf Liste und Karte zugleich. Unter 820 px Popup-Breite stehen Liste und Details untereinander und scrollen gemeinsam.
- **Check (Preflight):** Der Knopf *Check* links neben EXECUTE prüft, was die angehakten Karten brauchen, ohne etwas zu starten (~1 s, `POST /api/preflight`, `ros2_nexus/nexus_preflight.py`): Roboter erreichbar (nur Robot | Hardware, `robot_ip:=`), IP-Kameras / ZED am USB / Tobii, Ports der Karten frei (belegt von einem laufenden Nexus-Start zählt als in Ordnung), kein zweiter `move_group` / Motion Handler in derselben ROS-Domain (führt zu IK- und Controller-Fehlern), *Localhost only* gegenüber Server/Client, GPU-Speicher für ZED + YOLO / Ollama / Whisper, freier Plattenplatz und bei der VLA-M-Karte das Sprachmodell (Ollama und das Modell aus `llm_model:=` installiert? Sonst Warnung mit `bash src/control/vla_bridge/scripts/install_ollama.sh` – der Chat plant nicht, Ein-Klick *Grasp* / *Place here* gehen trotzdem). Das Ergebnis steht als Liste über dem Footer, Abweichungen zuerst, jede Zeile mit Ursache und Abhilfe und wo sinnvoll einem Knopf (*Stop stack* / *Stop process*, *Setup card*, *Kill Daemon*, *Details*). Bei mehr als einer solchen Zeile stoppt ***Stop all leftovers (n)*** im Kopf alle auf einmal. *Stop stack* / *Stop process* beendet die gemeldeten PIDs samt ihrem `ros2 launch` und dessen Nodes – sonst startet `respawn=True` den Node sofort neu (nur eigene Prozesse derselben ROS-Domain; INT → TERM → KILL, wer SIGINT ignoriert, bekommt gleich SIGTERM, `POST /api/preflight/stop`) und prüft danach neu. Jede Port-Zeile zeigt die Herkunft als Badge mit Icon und die Domain als zweites Badge: *Nexus* (Umgebungsvariable `NEXUS_PID` des startenden Backends, auch bei Starts ohne Terminal), *Nexus · closed* (dieses Backend läuft nicht mehr), *Claude chat*, *Terminal* oder *Left over*. Die Stack-Prüfung meldet `move_group`, Motion Handler, `ros2_control_node` und den Servo-Container. Typische Ursache: ein Terminal-Fenster mit mehreren Nexus-Tabs wurde geschlossen; Nexus signalisiert dann die Prozessgruppen der Befehle, damit keine Nodes übrig bleiben (`HUP_GUARD_SH` in `nexus_runs.py`); Prüfungen, die die Auswahl nicht braucht, sind eingeklappt, eine geänderte Auswahl markiert das Ergebnis als veraltet. **In Robot | Hardware prüft EXECUTE automatisch:** ein Fehler stoppt den Start (*Start anyway* / *Back*), Warnungen nicht (ein Toast nennt sie nach dem Start). Tests: `ros2_nexus/test/test_nexus_preflight.py`.
- **Parameter je Modus:** Werte, die nur im anderen Modus wirken, sind ausgegraut und werden nie angehängt (Robot | Digital Twin: *Robot | Hardware max speed / heartbeat / arm*, *Robot | Hardware: execute plans / always confirm*; Robot | Hardware: *Robot | Digital Twin max speed / heartbeat*); der Tooltip nennt den Grund. Karten mit Empfehlung zeigen oben **Recommended for Robot | Digital Twin / Robot | Hardware**: *✓ … settings set* oder *Apply … settings* mit den abweichenden Werten. Die Empfehlung wird beim ersten Öffnen einer Sequenz (Robot | Digital Twin / Robot | Hardware) einmal gesetzt (Merker `__mode_presets` in `launcher_config.json`), danach bleiben eigene Änderungen. Empfohlen: Servo-Stack *Gamepad + collision checker* und *Table plane* an; Robot | Hardware zusätzlich *arm before remote gamepad* an; VLA-M Robot | Digital Twin *Dry run* aus, Robot | Hardware zusätzlich *execute plans* + *always confirm* an. Das **(i)** der Karte nennt kurze Hinweise (Robot | Digital Twin / Robot | Hardware, `MODE_PRESETS` / `MODE_HINTS` in `ros2_nexus/js/mode_presets.js`).
- **Eyetracker-Karte:** Modus `Real World` (`gaze_grasp_routine_tobii_glasses`) oder `UI Gaze` (`gaze_control_ui_tobii_glasses gaze_tracker`, Tracker der Gaze-Control-Seite) – eine Karte, genau ein Modus.
- **VLA-M-Karte:** eigene Kategorie *VLA-M (Vision-Language-Action)* in RUN DEV SETUP und SERVER SETUP, übersprungen bis angehakt. Parameter: *LLM* (`ollama` / `anthropic`), *Dry run*, *Robot | Hardware: execute plans*, *Robot | Hardware: always confirm* (Modell im Bereich „Config Files“); Robot | Hardware braucht *execute plans* an (Empfehlung), sonst zeigt *Execute* nur den Plan; der Node startet `ollama serve` selbst (einmalig installieren: `bash src/control/vla_bridge/scripts/install_ollama.sh`); Details unter [VLA-M](vla.html).
- **Karte UX | Compact Interface:** *UX | Compact Interface (Touch-Display)* startet angehakt mit EXECUTE den Kiosk auf einem Zusatz-Touch-Display (siehe [UX | Compact Interface](robot_control_ui.html#touch-panel-nexus-webapp-touch)).
- **Wert-Parameter:** Launch-Argumente und Node-Parameter mit Werten (IPs, Zahlen, Auswahllisten) erscheinen als Eingabezeilen mit Quell-Badge `CONFIG` (YAML), `ARG` (Launch-Argument) oder `PARAM` (Node-Parameter). An den Befehl gehängt werden nur Werte, die vom Standard abweichen, Node-Parameter als `--ros-args -p`. Die Launch-Argumente inkl. eingebundener Launches liest das Backend aus (`/api/launch_details`).
- **Bereich „Config Files“:** pro Karte die YAML-Dateien, die der Launch lädt, mit den wichtigen Werten und Einheiten, geladen / nicht geladen für die aktuellen Argumente, überschriebene Werte durchgestrichen, Status `Live` / `Copy` / `Build needed` / `Not built` (`install/` verlinkt oder kopiert), alle Schlüssel und ein Button zum Kopieren des Pfads.
- **Suche & Filter** über Titel, Datei, Kategorie oder Port, **Theme** (Knopf *Dark / Light / Jarvis / Nord Blue ▾* im Footer links neben dem Zoom oder **Alt+T**: Liste mit Live-Vorschau, Enter übernehmen, Esc abbrechen; schaltet auch den Seitenhintergrund um das Popup; gleiche Liste wie UX | Control Interface und UX | Monitoring, nur dieser Browser; die Zeile *Language DE | EN* unten stellt die Texte des Popups live um, siehe [UX | Control Interface](robot_control_ui.html)) und ein **Localhost only**-Schalter in der DDS-Leiste (`ROS_LOCALHOST_ONLY=1` für diese Sequenz).
- **Toolbar:** Filter *All / Active / Inactive* mit Zählern, Drag-&-Drop-Hinweis und der Button **Kill Daemon** (siehe 7.2).
- **Hilfe (Footer):** Der Button **ⓘ Setup-Info-Karte** (quadratischer Icon-Button ganz rechts im Footer, rechts neben dem Zoom; Übersichtskarte Netzwerk & Hardware-Setup: Systemübersicht Clients → Server → Roboter, IP-Vergabe, Web-Adressen, Ports, Touch-Display, HTTP/HTTPS für VR, VLA-M; Umschalter **DE / EN** – dieselbe Karte wie im UX | Monitoring, `ui_shared/net_info.js`; *Als PDF exportieren* speichert sie im Nexus-App-Fenster direkt als `~/Dokumente/Setup_<Datum>.pdf` (eine Seite A4 hoch, hell) und öffnet die Datei); Knopf *Projekt-Doku* in der Fußleiste der Karte öffnet die Projekt-Doku); direkt links daneben öffnet der quadratische Button **Projekt-Doku** (Ebenen-Icon, Tooltip beim Überfahren) die Projekt-Doku `docs/project_docs.html` (`/ws/docs/project_docs.html`, neuer Tab) – 3D-Startseite und einziger Einstieg zu Bedienhandbuch, Setup-Guide, häufigen Fragen, Funktionen und allen Unterlagen (Menü oben rechts).
- **Optik:** Der Popup-Inhalt wird in 80 % Größe dargestellt (Browser-Popup `min(76vw, 1700px)` breit), eigene 3D-Checkboxen (WebKitGTK zeichnete den nativen Haken riesig und flach) und Sequenz-Karten mit kräftigerem farbigem Rand, dezentem Glow und Tiefe.

<img src="../img/nexus_run_dev_setup.png" width="90%" alt="UX | Nexus Launcher – RUN DEV SETUP (Robot | Digital Twin)">

*Start-Popup **RUN DEV SETUP** in der Betriebsart Robot | Digital Twin: Kopf mit Robot | Digital Twin / Robot | Hardware, DDS-Leiste (Benutzer, IP, Traffic, Domain, RMW, *localhost only*, *Details*), Suche und Filter *All / Active / Inactive*, *Backups*, *Kill Daemon*; links die Komponenten mit Node-Anzahl, rechts die gewählte Karte (*xArm Lite 6 – Base*) mit Launch-Datei, Parametern & Args, Launch-Struktur und Config-Dateien; Fußzeile mit *Check*, **EXECUTE Robot | Digital Twin**, Theme, Zoom und der Setup-Info-Card.*

**Manuelle Konfiguration:** Karten, Popups und Befehle stehen in `ros2_nexus/launcher_config.json` (im Git). Auswahlen, die sich bei jedem Klick ändern (`__cmd_args`, `__popups_args`, `__popups_active`, `__cards_collapsed`), speichert der UX | Nexus Launcher je Rechner in `~/.config/ros2_nexus/launcher_state.json` (Test-Instanz: neben der `NEXUS_CONFIG`-Kopie); `launcher_config.json` behält davon nur den alten Stand als Startwert für Rechner ohne diese Datei – keine Merge-Konflikte zwischen Laptop, Labor- und Home-PC. Um eigene Skripte oder Nodes manuell hinzuzufügen, muss diese JSON-Datei angepasst werden. Die WebApp lädt die Konfiguration dynamisch – ein Neuladen der Seite im Browser reicht aus.

---
<br>


### 7.8 CycloneDDS UDP Buffer Overflows (Point Cloud Lag)
**Ruckelnde Pointclouds in RViz:** ROS 2 (insbesondere CycloneDDS) versendet große Datenmengen wie Pointclouds (ZED Kamera) über viele kleine UDP-Pakete. Der Standard-Netzwerkpuffer des Linux-Kernels ist mit ca. 200 KB viel zu klein für diese Datenmengen. Wenn der Puffer überläuft, verwirft das Betriebssystem Pakete ("Receive Buffer Errors"), was zu extremen Lags in RViz führt.

Um dieses Problem zu lösen und einen flüssigen Datenstrom zu garantieren, müssen die UDP-Puffergrößen des Systems dauerhaft auf das Maximum (2 GB) erhöht werden:

```bash
# Temporäre Erhöhung (bis zum nächsten Neustart sofort aktiv):
sudo sysctl -w net.core.rmem_max=2147483647
sudo sysctl -w net.core.rmem_default=2147483647
sudo sysctl -w net.core.wmem_max=2147483647
sudo sysctl -w net.core.wmem_default=2147483647

# Dauerhafte Speicherung (überlebt Neustarts):
echo -e "net.core.rmem_max=2147483647\nnet.core.rmem_default=2147483647\nnet.core.wmem_max=2147483647\nnet.core.wmem_default=2147483647" | sudo tee /etc/sysctl.d/60-cyclonedds.conf
sudo sysctl -p /etc/sysctl.d/60-cyclonedds.conf
```

<br>

### 7.9 🔧 Fehlerbehebung & Häufige Fragen (FAQ)

<details>
<summary><b>🔽 Tabelle anzeigen</b> · 9 Symptome · wahrscheinliche Ursache · Diagnose & Lösung</summary>

| Symptom / Fehlermeldung | Wahrscheinliche Ursache | Empfohlene Diagnose & Lösung |
|---|---|---|
| **Roboter reagiert nicht (`Connection refused` / Timeout)** | Subnetz-Fehlkonfiguration oder Controller-Box ausgeschaltet. | Überprüfe, ob die xArm Controller-Box eingeschaltet ist. Stelle sicher, dass die Netzwerkkarte der Workstation eine feste IP im selben Subnetz hat (z. B. `192.168.1.xxx`, Maske `255.255.255.0`). Prüfe die Erreichbarkeit per `ping 192.168.1.xxx`. |
| **Web-UI meldet "DISCONNECTED" (Rote Status-Anzeige)** | `rosbridge_server` (Port 9090) läuft nicht oder ist blockiert. | Überprüfe, ob die WebSocket-Bridge aktiv ist (`ros2 node list | grep rosbridge`; nur über `ros2 launch http_robot_control_ui_p8081 http_robot_control_ui.launch.py` starten, nie `rosbridge_server` direkt: ohne Whitelist). Kontrolliere die Browser-Entwicklerkonsole (F12) auf abgelehnte Verbindungen. Stelle sicher, dass keine lokale Firewall Port 9090 blockiert. |
| **Gamepad-Eingaben bewegen den Roboter nicht** | Joy-Node ist falschem Eingabegerät zugeordnet oder falscher Modus. | Prüfe, ob der Xbox-Controller erkannt wird (`ls -l /dev/input/js*`). Teste Achsen mit `jstest /dev/input/js0`. Überprüfe, ob MoveIt Servo aktiv ist (Topic `/servo_server/status`). |
| **Punktwolke ruckelt oder friert in RViz2 ein** | UDP-Pufferüberlauf im Linux-Kernel bei hohem DDS-Durchsatz. | Führe die Puffererweiterungs-Befehle aus [Abschnitt 7.8](#78-cyclonedds-udp-buffer-overflows-point-cloud-lag) aus (`sudo sysctl -w net.core.rmem_max=2147483647`). |
| **Roboter stoppt abrupt / Servo verweigert Fahrt** | Kollisionsschutz (Tischplatte) oder Singularitätswächter aktiv. | Kontrolliere `/ui/collision_msg` auf aktive Warnungen. Prüfe die Statuscodes auf `/servo_server/status` (`0` = keine Warnung, `1` = Annäherung an Singularität, `2` = Halt: Singularität, `3` = Annäherung an Kollision, `4` = Halt: Kollision, `5` = Halt: Gelenkgrenze). Bewege den Arm mit dem LT-Trigger nach oben, um den Warnbereich zu verlassen. |
| **Stereolabs ZED Mini Kamera initialisiert nicht** | Kamera an USB 2.0 Port angeschlossen oder unzureichende Bandbreite. | Schließe die ZED Mini zwingend an einen blauen **USB 3.0 / 3.1** Port direkt am PC-Mainboard an (keine passiven USB-Hubs nutzen). Prüfe die Erkennung mit `lsusb` und `ZED_Diagnostic`. |
| **Voice Command Listener bricht mit fehlender IDL ab** | Eigenes ROS 2 IDL-Paket ist im Terminal nicht gesourct. | Führe `source install/setup.bash` im aktuellen Terminal aus, um die Schnittstelle `whisper_idl/action/Inference` verfügbar zu machen. |
| **Ein im Terminal gestarteter Node ist für die Web-UIs unsichtbar (z.B. VLA-M bleibt `OFFLINE`, obwohl `vla_bridge` läuft)** | Andere DDS-Umgebung. Die UX \| Nexus Launcher setzt sie je Sequenz über den Schalter **Localhost only** im Popup: an = `ROS_LOCALHOST_ONLY=1` + `CYCLONEDDS_URI=file://$HOME/mk_dev/dev_ws/ros2_nexus/cyclonedds.xml`, aus = `ROS_LOCALHOST_ONLY=0` ohne URI. Ein normales Terminal weicht oft ab. | Node aus der UX \| Nexus Launcher starten oder vorher dieselben Variablen setzen. Vergleich: `tr '\0' '\n' < /proc/$(pgrep -f rosbridge_websocket)/environ \| grep -E 'ROS_\|CYCLONE'`. |
| **UX \| Control Interface zeigt `Mode WAIT`, rosbridge-RTT `–` und keinen Roboter im Twin, obwohl Simulation und rosbridge laufen** | Verwaiste doppelte `rosapi_node`-Prozesse aus früheren Sitzungen (gleicher Knotenname) oder ein zweiter `move_group` – `/rosapi/nodes`-Aufrufe hängen. `rosapi_health` startet nur einen hängenden `/rosapi` aus dem eigenen Launch neu, keine Waisen – meldet Dubletten aber auf `/diagnostics` (UX \| Compact Interface › System). | Waisen per PID beenden und rosbridge neu starten. Test: `ros2 service call /rosapi/nodes rosapi_msgs/srv/Nodes`. |

</details>

---

[⬅ Zurück: Installation & Voraussetzungen](installation.html) · [🏠 Übersicht](../readme-de.html) · [⬆ Nach oben](#top) · [Weiter: Betriebsmodi & Gamepad-Teleoperation ➡](teleoperation.html)
