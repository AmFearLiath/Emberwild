# Oberflächen
src/ui/styles/emberwildUI.css ist in Spiel, Verwaltung und Portal eingebunden. --va-gold markiert Tastaturfokus und Auswahl, --va-rim fasst Werkzeuge ein, --va-panel und --va-ink bilden den dunklen Grund und die helle Schrift. --va-motion setzt 140 ms für einfache Farbwechsel, bei reduzierter Bewegung 0 ms. Spezifischere vorhandene Regeln können diese Grundwerte überschreiben.

Für den Dungeoneditor .de-btn mit den vorhandenen Varianten hot, on, good, note und bad verwenden. [Bauansicht](editor-neu.jpg). Status durch Text und Symbol absichern. Tastaturfokus muss sichtbar bleiben. Vor Migration weiterer Dialoge Escape, Fokuswechsel, Tastenkürzel, lange deutsche und englische Bezeichnungen prüfen.

Die Leiste in crown.css verdichtet zuerst Abstände, dann die Skalierung. Unter 881 Pixeln entfallen Ressourcensymbole zugunsten der Beschriftungen. Für sehr schmale Fenster, große Vorräte und Browser ohne CSS-Zoom ist die Abnahme offen.
