<a name="top"></a>

# 🕶 MR-Brille (Magic Leap 2)

[🏠 Übersicht](../readme-de.html) · [🇬🇧 English](../en/mr_magicleap2.html) · Kapitel 3.5b

---

## 3.5b Funktion: MR-Ansicht des echten Roboters
*Die Magic Leap 2 zeigt den echten xArm Lite 6 durch das Glas, mit Einblendungen am Arm und auf dem Tisch. Nur Anzeige – aus der Brille bewegt sich nichts; einzige Aktion mit Wirkung ist der E-STOP (Leiste unter der Blickachse und Tafel).*

> **Stand (2026-10-25):** vorbereitet, noch nicht mit der Magic Leap 2 getestet. Desktop-Vorschau, Node und Ausrichtungs-Rechnung sind getestet.

### Starten

1. UX | Nexus Launcher → Karte **MR Headset (Magic Leap 2)** → `ros2 launch mr_magicleap2 mr_magicleap2.launch.py` (HTTPS 8443 + rosbridge WSS 9091 + `mr_headset_bridge`, ohne den VR-Teleop-Node). Sind 8443/9091 schon belegt (VR Quest 3 Teleop läuft), startet der Launch nur die Bridge und die Brille nutzt den laufenden Server; nichts wird beendet. Reihenfolge: erst VR Quest 3 Teleop, dann MR – der VR-Launch macht Port 8443 für sich frei.
2. Browser der Magic Leap 2 (gleiches Netz wie der Roboter-PC) → `https://<PC-IP>:8443/`, Zertifikat annehmen, einmal auch `https://<PC-IP>:9091/`, neu laden. Abkürzung: QR-Symbol neben dem Adressfeld des Magic-Leap-Browsers.
3. Viewport-Leiste → Knopf **MR** (Brillen-Symbol, neben VR) oder XR-Menü → **MR Headset (Magic Leap 2)**. Immersive Sitzung erlauben.
4. **End MR** auf der Tafel, erneut **MR** oder die Menü-Taste am Controller (System) beendet die Sitzung. Bumper oder **Panel here** holt die Tafel vor den Blick.

Ohne AR-Brille (Desktop-Browser) zeigt derselbe Knopf die MR-Ebenen als **Vorschau** im 3D-Viewport. Derselbe Knopf groß: Bereichs-Leiste → **Remote Teleop** → Seite **MR headset**.

### Ausrichten (erstes Mal, nach Verschieben des Tischs)

Noch nicht ausgerichtet → die Tafel öffnet mit **Align to the robot** (Knopf **Align now**); nach Verschieben des Tischs **Re-align** drücken. Spitze des Controllers (oder Zeigefingerspitze, Hand-Tracking) an jeden Punkt halten, Trigger drücken (oder kneifen):

| Punkt | Lage in `link_base` |
|---|---|
| Spitze der Saugdüse | Live-TCP-Pose (`/ui/eef_position`, mm) – Arm zwischen den Punkten am Desktop verfahren = weitere Punkte |
| Tischecke links (+Y) am Roboter | `x = −0,082 m`, `y = +0,40 m` (Twin-Tisch, `lab_room.js` `TABLE`) |
| Tischecke rechts (−Y) am Roboter | `x = −0,082 m`, `y = −0,40 m` |
| Ferne Ecken (optional) | `x = +1,118 m`, `y = ±0,40 m` |

- Ab 2 Punkten (mindestens 15 cm auseinander) zeigt die Tafel die Güte: `±mm` (grün ≤ 10 mm, gelb ≤ 25 mm, darüber rot → neu messen) und den größten Fehler.
- **Use alignment** speichert im Browser (`localStorage rcu.mr.calib`) und über `/mr/calibration_set` in `~/.ros/mr_magicleap2/calibration.json`; der Node schickt sie latched auf `/mr/calibration` zurück.
- Feinschritte: X/Y/Z ±5 mm, Drehen ±0,5°. **Virtual arm** einschalten = Twin-Arm mit dem echten vergleichen.
- Der echte Tisch muss dem Twin-Tisch entsprechen (1,20 × 0,80 m, schmale Kante bündig mit dem Roboterfuß); sonst nur Saugdüsen-Punkte nehmen.

### Was die Brille zeigt

| Ebene | Was man sieht | Wozu |
|---|---|---|
| Work surface | Eckwinkel an den vier Tischecken, Achsen X/Y als Pfeile an der Basis, Marke `Aligned ±… mm` (gelb ab 10 mm, rot über 25 mm „measure again“, `Aligned by the PC – check` = vom Roboter-PC übernommen) | Ausrichtung auf einen Blick prüfen, mit Zahl |
| Reach on table | blaues Band bis zur Reichweite auf Tischhöhe, Sockelzone (100 mm) gestrichelt, Marke in Armrichtung, Karte `REACH USED … %` mit Rest in mm (gelb unter 30 mm Rest) | wo der Arm greifen kann und wie viel Reichweite schon genutzt ist |
| TCP drop line | Lot von der Düse auf den Tisch, Landepunkt mit Ringen (der äußere zieht sich beim Absenken zusammen), Ring auf Höhe der Z Collision Level, Karte `TO Z LIMIT … mm` (gelb innerhalb 20 mm; Z-Grenze aus: `NOZZLE HEIGHT`), Marke Greifer (`Suction on` blau) | wo die Düse aufsetzen würde und wie viel Luft bis zur Z-Grenze bleibt |
| Status ring | Leuchtring um die Basis: weiß steht, grün fährt oder Ablauf läuft, gelb `OFFLINE` / `NO TELEMETRY`, rot `E-STOP` (auch `NOT CONFIRMED` / `NOT SENT`); Text mit Hinweis nur bei Störung. Modus und Tempo stehen in der Sicherheitsleiste | Zustand direkt am Arm, ohne Dauertext |
| Joint limits | nur Gelenke innerhalb 15° vor ihrer Grenze: Bereich als Bogen, gelbe Warnzone, Zeiger, `J3 · 12° left`; liegt vor dem Arm, ohne Telemetrie aus (Standard an) | welches Gelenk gleich an seine Grenze kommt |
| Distance hint | gestrichelte Linie auf Tischhöhe bei Reichweite + 25 cm (0,69 m), Beschriftung `Keep-out while moving`; steht der Kopf innerhalb, während der Arm fährt oder ein Ablauf läuft: gelber Bogen mit Pfeilen zum Nutzer hin + Karte `STEP BACK … m`; nur ausgerichtet | aus dem fahrenden Arm heraushalten – Hinweis, **keine** Schutzfunktion |

Ebenfalls sichtbar, weil in derselben Szene: Pfad-Vorschau, Ghost, virtuelle Objekte des Mixed-Reality-Modus (N49). Virtueller Tisch, Raster und Laborraum sind aus. Sicherheitsleiste unter der Blickachse (folgt dem Kopf): rotes **E-STOP**-Feld (zielen + Trigger), Robot | Hardware / Robot | Digital Twin, Zustand, Tempo, Steuerungs-Lock, Ausrichtung (`PC ALIGN?` = vom Roboter-PC übernommen, mit **Virtual arm** vergleichen).

**Rückmeldung E-STOP:** keine rosbridge-Verbindung → `E-STOP NOT SENT`; keine Quittung des Nodes innerhalb 1,5 s → `E-STOP NOT CONFIRMED` – dann den Hardware-Not-Aus drücken.

### Desktop: Seite Remote Teleop › MR headset

Bereichs-Leiste → **Remote Teleop** → Seite **MR headset** (Brillen-Symbol, neben **VR headset**). Nur Anzeige, kein Knopf dort bewegt den Roboter.

| Teil | Was er zeigt |
|---|---|
| Statusring **MR ready** | linke Hälfte = Ausrichtung, rechte Hälfte = Brillen-Nutzer; grün = bereit, gelb = prüfen, neutral = aus; daneben der Zustand in Worten (`±mm` und Abstand des Brillen-Nutzers stehen unter Status). Großer Knopf rechts = **MR** der Viewport-Leiste (hier **MR preview** zum Ein- und Ausblenden, im Browser der Magic Leap 2 **Enter MR** = Brillen-Ansicht) |
| **What is MR?** | 3 Schritte für Neulinge; offen, bis die Ausrichtung gut ist |
| Status | Ausrichtung (Bewertung Good ≤ 10 mm / OK ≤ 25 mm / Measure again, Quelle, Zeit) und Brillen-Nutzer (verbunden / Signal weg / nicht verbunden aus `/mr/operator`, Abstand zur Basis-Achse, Warnung **Inside the reach**) |
| Layers | Matrix **Headset** \| **PC preview**: jede Ebene hat je Ansicht einen eigenen Schalter (`localStorage rcu.mr.layers` `{headset, pc, v: 2}`; eine ältere einzelne Einstellung gilt für beide, ein Schalterstand von **Joint limits** vor v 2 nicht mehr). **Headset user** ist in der Spalte Headset gesperrt (der Nutzer sähe einen Ring um den eigenen Kopf) |
| Alignment – last 3 | Zeit, Quelle, Fehler, Bewertung (`localStorage rcu.mr.calib.hist`, auch Ausrichtungen, die vom Node zurückkommen; Feinschritte ändern den letzten Eintrag) |

Die Seite **VR headset** hat oben den großen Knopf **Enter VR** (Meta Quest 3) mit Zustand daneben; darunter stehen **MR Headset (Magic Leap 2)**, **Passthrough AR (Meta Quest 3)** und **VR mirror window** als Tabelle mit je einem Knopf.

### Desktop: wer die Brille trägt

Ebene **Headset user** im 3D-Viewport: Kopfring, Blickrichtung, Standpunkt auf Tischhöhe und Karte `HEADSET USER … m` (Abstand zur Linie von **Distance hint**, gelb bei Warnung) aus `/mr/operator` (nur ausgerichtet und nicht älter als 3 s).

**Darstellung aller Ebenen:** Linien haben echte Breite (2–5 mm) und im Viewport eine dunkle Kontur (in der durchsichtigen Brille aus, Schwarz wäre unsichtbar); Etiketten halten ihre Lesegröße (wachsen ab 0,85 m mit dem Abstand, in der Brille 1,4-fach) und rücken nach oben, statt einander zu verdecken – Warnungen bekommen zuerst ihren Platz. Weiß = normal, Blau = Info, Grün = fährt, Gelb = Warnung, Rot = Stopp.

### ROS 2

| Name | Typ | Inhalt |
|---|---|---|
| `/mr/headset_pose` | `std_msgs/String` (JSON, 5 Hz, Browser → Node) | Kopf + Blickrichtung in `link_base`, ausgerichtet ja/nein, ±mm |
| `/mr/operator` | `std_msgs/String` (JSON, 5 Hz) | aktiv, veraltet, Abstand zur Basisachse, Zone `inside`/`near`/`outside`/`unknown` |
| `/mr/calibration_set` | `std_msgs/String` (Browser → Node) | Ausrichtung x, y, z, yaw, ±mm |
| `/mr/calibration` | `std_msgs/String`, transient local | gespeicherte Ausrichtung |
| TF `link_base → mr_headset` | tf2 | Kopf-Pose (nur ausgerichtet) |

Parameter des Nodes `mr_headset_bridge`: `reach_m` 0,44, `margin_m` 0,25, `stale_s` 1,5, `publish_tf` true, `calib_file` (`~/.ros/mr_magicleap2/calibration.json`), `base_frame` `link_base`, `head_frame` `mr_headset`. Launch-Argumente: `https` (true), `reach_m`, `margin_m`. Die Zone ist ein Hinweis (Log, Desktop), **kein** Sicherheitssignal.

### Dateien

- `js/twin/mr_session.js` – Sitzung, Tafel, Sicherheitsleiste, Ausrichtung
- `js/twin/mr_layers.js` – Ebenen (auch Desktop-Vorschau), Schalter je Ansicht Brille / PC; Zeichen-Baukasten `mr_draw.js`, Rechenlogik der Anzeigen `mr_metrics.js` (Test `test/test_mr_metrics.py`)
- `js/mr_page.js` – Seite Remote Teleop › MR headset
- `js/twin/mr_calib.js` – 4-DoF-Ausgleich (Test `test/test_mr_calib.py`)
- `src/input_devices/mr_magicleap2/` – Node `mr_headset_bridge`, Launch `mr_magicleap2.launch.py`, Tests `test/test_core.py`

---

[⬅ Zurück: VR-Teleoperation](vr_quest3.html) · [🏠 Übersicht](../readme-de.html) · [⬆ Nach oben](#top) · [Weiter: UX | Control Interface & Motion-Backend ➡](robot_control_ui.html)
