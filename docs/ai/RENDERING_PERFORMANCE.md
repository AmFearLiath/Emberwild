# Messung im Thronsaal
Chromium ohne Fenster, SwiftShader zugelassen, niedrige Qualität, 1280 × 720, Gruftvorlage mit Kamera bei (1 / 2,1 / 5). Nach sechs Sekunden zwölf requestAnimationFrame-Intervalle gemessen. Aufruf aus dem Projektordner mit python .astra/saalvergleich.py benötigt Playwright, Chromium, Port 8195 und die lokale Ausgangskopie. Der Paarlauf liefert nur decor.js und stamps.js im ersten Durchgang aus der Sicherung. Pro Seite ein frisches Profil.

| Lauf | ms/Bild | Bilder/s | Aufrufe | Dreiecke | Geometrien | Texturen | JS-Heap ca. MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| Erstes Ausgangsbild |103,3|9,68|104|160473|153|52|286|
| Erste Variante |268,4|3,73|106|161593|156|54|254|
| Zweite Variante |280,3|3,57|108|161601|157|54|254|
| Paarlauf vorher |233,9|4,28|104|160921|156|54|269|
| Paarlauf nachher |280,0|3,57|106|161689|157|54|239|

Die Bildzeit stieg im Paarlauf um rund 20 Prozent. Eine Ursache ist nicht isoliert. Die Ausgangswerte schwanken stark. Eigenständige Dokumente mit unterschiedlichen IDs, Figurenausstattung und Hintergrundlast sind mögliche Einflüsse. Kein Nachweis einer Beschleunigung oder gleichbleibenden Leistung. JS-Heap ist kein Grafikspeicher. GPU-Zeit, VRAM und Langzeitverhalten sind offen.

Arbeitsbudget für diese Szene je gleicher Ansicht maximal vier zusätzliche Aufrufe, ein Prozent mehr Dreiecke und keine zusätzlichen Echtzeitlichter. Pen schreibt in bestehende Materialgruppen. Keine neue PostFX-Stufe. Vor breiter Übertragung mindestens drei wechselnde Durchläufe mit identischem Charakter, 300 Bildern und GPU auf Zielhardware durchführen. Bei mehr als fünf Prozent längerer medianer Bildzeit Ursache vor Ausweitung klären. Auch in Hallstein mit NPCs und bei Bosswarnungen messen.

## Zweiter Stand mit Glasfenstern
Auf Hoch liest der bestehende Bereinigungsschritt die Tiefe in vier gegenüberliegenden Paaren und dämpft lokale Kontaktbereiche. Dafür wird der Tiefen- und Schablonenpuffer aufgelöst. Zusätzliche Speicherbandbreite und acht Nachbarabfragen je Pixel sind auf echter Hardware zu prüfen. Niedrig und Mittel verzichten auf diese Abfragen.

Chromium, 1280 × 720, zwölf Bildintervalle, geringe Aussagekraft für reale Geräte. [Hoch](halle.jpg) mit offener Decke 190 Aufrufe, 270656 Dreiecke, 157 Geometrien, 70 Texturen, rund 445 ms/Bild oder 2,25 Bilder/s. [Niedrig mit Decke](audienz.jpg) bei anderer Kamera 106 Aufrufe, 176589 Dreiecke, 163 Geometrien, 55 Texturen, rund 263 ms/Bild oder 3,8 Bilder/s. Beide meldeten rund 239 MB JS-Heap. Beide Testläufe kehrten per F8 zurück. Wegen des anderen Bildausschnitts und der Decke sind die Werte nicht direkt mit der ersten Messreihe vergleichbar. Die Budgetfreigabe bleibt offen.

## Tiermaterial
Die bisherige 27-Zellen-Suche der Kristallmutation entfällt. Drei Rauschabfragen formen die Kanäle, eine weitere liefert Nahdetails. Keine zusätzlichen Texturkarten oder Lichtquellen. Oberflächenpartikel verwenden 42 Prozent der bisherigen Basisrate. Umlaufende Spuren nutzen einen zeitbasierten Restwert und höchstens fünf Schritte pro Spur und Aktualisierung. Partikel enden bei 34 Metern Heldenabstand, die Adern blenden bis 51 Meter aus.

Im Klangturm mit je einem Testtier meldete die Gesamtszene 160 Zeichenaufrufe bei Wolf und Pferd sowie 155 beim Reh. Zehn Bildintervalle im Testbrowser dauerten je Tier insgesamt rund 2,1 Sekunden. Das ist keine Messung der reinen Shaderkosten. Vergleichswerte einer realen GPU, Herden und verschiedener Grafiktreiber fehlen.
