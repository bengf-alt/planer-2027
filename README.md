# 2027 Planner Plus

Eine installierbare, mobile-first PWA für Ziele, Tagesplanung, Lernen, Essen und Training. Sie läuft ohne Konto, API-Key oder Backend. Die Daten bleiben lokal im Browser.

## Lokal starten

Im Ordner `2027-planner-pwa`:

```bash
node server.mjs
```

Danach `http://localhost:8000` öffnen. Alternativ `python -m http.server 8000` oder `npx serve .`. `server.mjs` nutzt nur Node-Bordmittel. Ein HTTP-Server ist nötig, damit der Service Worker aktiv wird; direkte `file://`-Öffnung unterstützt Offline-Caching nicht.

## Auf Android installieren

1. Projekt optional über GitHub Pages, Netlify oder Vercel als statische Website veröffentlichen.
2. Die HTTPS-Adresse in Chrome auf Android öffnen.
3. Chrome-Menü `⋮` → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.
4. Installation bestätigen. Nach dem ersten Laden kann die App offline starten.

Die App synchronisiert PC und Smartphone nicht. Exportiere im Drei-Punkte-Menü ein JSON-Backup und importiere es auf dem anderen Gerät. Browserdaten können beim Löschen des Browser-Speichers verloren gehen.

## Funktionen

- 2027-Ziele, Tages-Score, Top-3-Aufgaben, Ernährungs-Checkpoints und Lern-/Aktivitäts-Logbuch
- Claude-Brief und Trainings-Coach über Copy-and-paste, ohne API
- Gym, Laufen und Basketball mit saisonaler Umschaltung ab Mai 2027
- Muskelkarten, Trainingseinheiten, gespeicherte Gewichte und Plattenvisualisierung
- Garmin CSV/GPX/FIT-Import sowie Strong/Hevy-CSV und Apple-Health-XML
- 365-Tage-Jahresansicht, 12 Medaillen, 6 Farben und 6 Hintergründe
- JSON-Backup und Restore, Offline-Cache und installierbares PWA-Manifest

## Grenzen

Es gibt keinen Live-Smartwatch-Sync. FIT-Dateien werden lokal eingelesen; die Übersicht zeigt die Anzahl erfasster FIT-Datensätze. Automatische Geräte- oder Cloud-Synchronisierung ist nicht enthalten. Kalender und E-Mail können nur in den Einstellungen des jeweils verwendeten Claude-Produkts verbunden werden.
