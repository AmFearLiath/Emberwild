# Wendelauen — Provinz-Gebäudeplan & Ausbau-Roadmap

Dieses Dokument hält alle geplanten, eigenständigen **3D-Gebäude für den Baubereich der Wendelauen** (außerhalb der Hallsteiner Burgmauern, `allowedAreas: ['greyfields', 'province']`) kategorienweise fest. Jedes Gebäude wird als eigenes PBR-texturiertes Blender-4.2-GLB (`assets/models/custom/prov_*.glb`) erstellt, im `assetIndex.js` registriert und als vollwertiger Bauplan im Baueditor eingebunden.

---

## Kategorie 1: Landwirtschaft, Ernährung & Natur *(Abgeschlossen)*
Versorgung von Hallstein, Nahrungsproduktion, Alchemie-Zutaten & lebendiges Umland.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Windmühle & Bäckerei** | `prov_windmill_bakery` | `prov_windmill_bakery.glb` | Animierte Flügel (`WindmillSails`), +18 Nahrung, +8 Gold, +15 % Ertragsbonus |
| [x] | **Kornfeld-Gehöft & Scheune** | `prov_grain_farmstead` | `prov_grain_farmstead.glb` | Scheune, Getreidebeete & Heuschober; +16 Nahrung, +6 Gold |
| [x] | **Weingut & Mosterei** | `prov_vineyard_orchard` | `prov_vineyard_orchard.glb` | Kelterhaus, Weinreben & Fässer; +10 Nahrung, +12 Gold, +4 Essenz |
| [x] | **Imkerei & Kräuterwiese** | `prov_apiary_meadow` | `prov_apiary_meadow.glb` | Bienenstöcke, Honigstand & Heilblüten; +8 Nahrung, +10 Natur-Essenz |
| [x] | **Fischereisteg & Räucherhütte** | `prov_fishing_pier` | `prov_fishing_pier.glb` | Holzsteg, Räucherofen, Netze & Boot; +14 Nahrung, +8 Gold |

---

## Kategorie 2: Rohstoffe & Großhandwerk *(Abgeschlossen)*
Platzintensive Betriebe zur Belieferung der Hallsteiner Werkstätten.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Holzfällerlager & Sägemühle** | `prov_lumber_camp` | `prov_lumber_camp.glb` | Gattersäge, Kran & Stammstapel; +18 Holz |
| [x] | **Steinbruch & Steinmetz-Werkhof** | `prov_stone_quarry` | `prov_stone_quarry.glb` | Flaschenzug, Quaderlager & Hütte; +18 Stein |
| [x] | **Erzstollen & Köhlerei** | `prov_ore_mine` | `prov_ore_mine.glb` | Stolleneingang, Lore & Kohlenmeiler; +16 Eisen, +6 Gold |
| [x] | **Gerberei & Weberei** | `prov_tannery_weaver` | `prov_tannery_weaver.glb` | Fell-Spannrahmen, Färbebottiche & Webstuhl; +14 Gold, +6 Wehrkraft |

---

## Kategorie 3: Wohnraum & Weiler-Leben *(Abgeschlossen)*
Bevölkerungswachstum, Steuereinnahmen & lebendige Weiler-Atmosphäre.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Siedler-Kate (Klein)** | `prov_settler_cottage` | `prov_settler_cottage.glb` | Schlichtes Fachwerkhaus mit Beet; +2 Bewohner, +4 Gold |
| [x] | **Handwerker-Hof (Mittel)** | `prov_artisan_homestead` | `prov_artisan_homestead.glb` | Zweistöckiger Hof mit Schuppen; +4 Bewohner, +10 Gold |
| [x] | **Gutshaus / Herrenhaus (Groß)** | `prov_manor_house` | `prov_manor_house.glb` | Repräsentatives Herrenhaus mit Erker; +6 Bewohner, +22 Gold |
| [x] | **Weiler-Rasthaus „Am Wegkreuz“** | `prov_roadside_inn` | `prov_roadside_inn.glb` | Gasthaus an der Handelsstraße; +2 Bewohner, +18 Gold, Moral-Bonus |
| [x] | **Dorfbrunnen & Waschplatz** | `prov_village_well` | `prov_village_well.glb` | Überdachter Brunnen mit Waschtrögen; Moral- & Heilbonus |

---

## Kategorie 4: Tierzucht, Gestüt & Bestiarium-Außenstellen *(Abgeschlossen)*
Verbindung zu Reittieren `[H]` und Gen-/Kreaturenforschung `[U]`.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Große Reittier- & Pferdekoppel** | `prov_mount_paddock_lg` | `prov_mount_paddock_lg.glb` | Großes Gehege mit Unterstand & Hindernissen; +Reittier-Bindung & Tempo |
| [x] | **Wildtier-Forschungsstation (Bestiarium)** | `prov_bestiary_outpost` | `prov_bestiary_outpost.glb` | Beobachtungsturm & Proben-Labor; +Bestiarium-EP & Proben |
| [x] | **Schaf- & Rinderweide mit Hirtenhütte** | `prov_livestock_pasture` | `prov_livestock_pasture.glb` | Hirtenhütte, Futterraufe & Weidezaun; +14 Nahrung, +8 Gold |
| [x] | **Falknerei & Späher-Voliere** | `prov_falconry_tower` | `prov_falconry_tower.glb` | Holzturm mit Sitzstangen; +10 Wehrkraft, +Karten-Aufklärung |

---

## Kategorie 5: Handel, Reisen & Logistik *(Abgeschlossen)*
Überregionale Routen, Schnellreise & Infrastruktur.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Karawanen-Kontor & Handelsdepot** | `prov_caravan_depot` | `prov_caravan_depot.glb` | Gedeckter Umschlagplatz & Fuhrwerke; +28 Gold, Karawanen-Bonus |
| [x] | **Feld-Wegstein (Provinz-Station)** | `prov_field_waystone` | `prov_field_waystone.glb` | Eigener Schnellreise-Anker im Weiler; +6 Essenz |
| [x] | **Handelsbrücke & Wegkreuz-Bogen** | `prov_trade_bridge` | `prov_trade_bridge.glb` | Stein-/Holzbrücke & Wegweiser für Straßennetze |

---

## Kategorie 6: Grenzsicherung, Schleier-Forschung & Schutz *(Abgeschlossen)*
Verteidigung der Weiler, Riss-Forschung & spirituelle Rückzugsorte.

| Status | Gebäude | Blueprint-ID | GLB-Datei | Funktion & Boni |
| :---: | :--- | :--- | :--- | :--- |
| [x] | **Grenz-Wachturm mit Signalfeuer** | `prov_border_watchtower` | `prov_border_watchtower.glb` | Hoher Wachturm mit Leuchtfeuer; +22 Wehrkraft, sicheres Umland |
| [x] | **Feld-Bastion & Palisaden-Tor** | `prov_field_bastion` | `prov_field_bastion.glb` | Befestigter Vorposten; +28 Wehrkraft, Garnisons-Schutz |
| [x] | **Schleier-Messstation (Resonanz-Obelisk)** | `prov_veil_observatory` | `prov_veil_observatory.glb` | Bronze-/Stein-Apparatur; +16 Essenz, +Magie-Resonanz |
| [x] | **Heiliger Hain & Gedenkschrein** | `prov_sacred_grove` | `prov_sacred_grove.glb` | Steinkreis, Baum & Laternen; +12 Essenz, Heil- & Segens-Aura |
