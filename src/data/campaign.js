// Zusätzliche Bedingungen neben Stufe, Klasse, Baukategorie und Bauplanbesitz.
export const CAMPAIGN = {};
function stage(quest, de, en, ids, alternative = null) {
  for (const id of ids.split(' ')) CAMPAIGN[id] = { quest, de, en, alternative };
}
stage('ashAtTheGate', 'Wachbastion', 'Watch bastion', 'plot:watch_bastion');
stage('silentBell', 'Taverne', 'Tavern', 'plot:grand_tavern');
stage('beneathChapel', 'Stallungen und Zucht', 'Stables and breeding', 'plot:royal_stables breed');
stage('whatSleeps', 'Druidenheiligtum', 'Druid sanctuary', 'plot:druid_sanctuary');
stage('intoHollow', 'Arkanschmiede', 'Arcane forge', 'plot:arcane_forge');
stage('theForgottenGreenhouse', 'Plantage', 'Plantation', 'plot:ember_plantation', 'firstWater');
stage('ashKing', 'Glutdenkmal', 'Ember monument', 'plot:ember_monument');
stage('firstBuilders', 'Handwerkerhof', 'Artisan homestead', 'plan:prov_artisan_homestead');
stage('crossingStreams', 'Handelsbrücke', 'Trade bridge', 'plan:prov_trade_bridge');
stage('firstWater', 'Festungs-Zierbrunnen', 'Castle fountain', 'plan:decor_village_fountain');
stage('threeNodes', 'Wegstein', 'Waystone', 'plan:prov_field_waystone');
stage('lostLivestock', 'Bestiariumsposten', 'Bestiary outpost', 'plan:prov_bestiary_outpost');
stage('theAshHarvest', 'Erntewissen · bis zu 3 Nahrung je Zyklus', 'Harvest lore · up to 3 food per cycle', 'harvest');
stage('wildTamer', 'Große Koppel', 'Large paddock', 'plan:prov_mount_paddock_lg');
stage('crownListens', 'Karawanendepot', 'Caravan depot', 'plan:prov_caravan_depot');
stage('handUnderArdun', 'Schleierobservatorium', 'Veil observatory', 'plan:prov_veil_observatory');
stage('firstBuilders', 'Klassenkunst ab Stufe 14', 'Class skill from level 14', 'skill:chainHook skill:shardstorm skill:barrowGolem');
stage('vaelithUnbound', 'Klassenkunst ab Stufe 17', 'Class skill from level 17', 'skill:anvilDrop skill:stormcall skill:dreadWail');
stage('brokenWeave', 'Meisterkunst ab Stufe 20', 'Master skill from level 20', 'skill:wrathOfIron skill:heavensBreak skill:paleLegion');
stage('orderOfSilence', 'Glutkatalyse ab Forschung 3', 'Catalysis from research 3', 'catalyst');
stage('eightNames', 'Zucht IV ab Forschung 5', 'Breeding IV from research 5', 'breed4');
stage('silentBell', 'Steinbefestigungen', 'Stone fortifications', 'plan:defense_stone_wall plan:defense_gatehouse');
stage('whatSleeps', 'Zweite Ausbaustufe', 'Building tier II', 'upgrade:2');
stage('brokenWeave', 'Dritte Ausbaustufe', 'Building tier III', 'upgrade:3');
stage('intoHollow', 'Erzstollen', 'Ore mine', 'plan:prov_ore_mine');
stage('theAshHarvest', 'Mühle und Bäckerei', 'Mill and bakery', 'plan:prov_windmill_bakery', 'firstWater');
stage('theForgottenGreenhouse', 'Imkerei', 'Apiary', 'plan:prov_apiary_meadow');
stage('lostLivestock', 'Rinderweide', 'Cattle pasture', 'plan:pasture_cattle_corral plan:prov_livestock_pasture');
stage('wildTamer', 'Wildtierrefugium', 'Wild sanctuary', 'plan:pasture_wild_sanctuary');
stage('orderOfSilence', 'Ritterkaserne', 'Knights’ barracks', 'plan:citadel_knights_barracks');
stage('oathAtTheSeal', 'Arkanes Sanktuarium', 'Arcane sanctuary', 'plan:citadel_arcane_spire');
stage('eightNames', 'Königliche Esse', 'Royal forge', 'plan:citadel_royal_forge plan:official_citadel_royal_forge');
stage('beyondTheVeil', 'Schatzkammer', 'Treasury', 'plan:citadel_treasury_vault');
stage('songFromTheDeep', 'Goldahorn', 'Golden maple', 'plan:decor_gold_maple');
stage('uldrunChorus', 'Weingut', 'Vineyard', 'plan:prov_vineyard_orchard');
stage('tactmasterChoir', 'Feldbastion', 'Field bastion', 'plan:prov_field_bastion');
stage('kingBeneathStone', 'Befestigtes Dorftor', 'Fortified village gate', 'plan:village_fortified_gate');
stage(null, 'Späteres Kapitel', 'Future chapter',
  'plan:official_manor_house plan:pasture_alpaca_meadow plan:decor_gold_mushrooms plan:prov_falconry_tower plan:prov_sacred_grove plan:prov_manor_house plan:decor_ancient_oak talent:ic_zornOhneEnde talent:hw_gefrorenerHimmel talent:gc_einzelstimme');

export function permitted(id, c) {
  const rule = CAMPAIGN[id];
  if (!rule || !c?.unlocks?.campaign || c.unlocks.all || c.dgnTest) return true;
  const done = q => q && c.quests?.[q]?.state === 'done';
  return !!(done(rule.quest) || done(rule.alternative));
}

// Eintrag im Auftragsbuch nach der Abgabe.
export const FIELD_NOTES = {
  ashAtTheGate: ['Hagen braucht Augen auf der Mauer. In Hallstein kannst du jetzt eine Wachbastion errichten.', 'Hagen needs eyes on the wall. You can now build a watch bastion in Hallstein.'],
  beneathChapel: ['Die Straße zum Stall ist wieder ruhig. Wähle im Bestiarium zwei Tiere und lege acht Rationen bereit. Proben beider Arten helfen bei der nächsten Zucht.', 'The road to the stables is quiet again. Choose two animals in the bestiary and set aside eight food. Study both species to improve the next litter.'],
  lostLivestock: ['Martha kennt jedes Tier am Gang. Weise sie dem Hof zu oder baue draußen eine Weide für die Herde.', 'Martha knows each animal by its gait. Assign her to the farm or set up a pasture for the herd.'],
  theAshHarvest: ['Gerwin behält die kräftigsten Körner für die nächste Aussaat. Solange der Hof arbeitet, bringt jede Ausbaustufe eine zusätzliche Ration je Ernte.', 'Gerwin saves the strongest seeds. Each tier of an active farm adds one ration per harvest.'],
  firstBuilders: ['Die Kerben im Stein sind Maße. Überträgst du sie auf Holz, lässt sich daraus der Rahmen eines Handwerkerhofs zimmern.', 'The marks in the stone are measurements. Transfer them to timber to frame an artisan homestead.'],
  orderOfSilence: ['Bei der dritten Forschungsstufe beider Arten lässt sich die Glut dosieren. Fünf Essenzen erhöhen die Chance auf eine neue Mutation.', 'At research level three in both species, five essence can improve the chance of a new mutation.'],
  eightNames: ['Die alten Register zeigen, welche Linien sich vertragen. Erforsche beide Arten bis Stufe fünf, um Tiere des vierten Rangs zu züchten.', 'The registers reveal compatible lines. Study both species to level five to breed tier IV animals.'],
};
