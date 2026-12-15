// NPC-Textbestand (Deutsch) für Hallstein Living Minds. Wird von npcs/npcDialogueEngine.js als `npc_lines`
// in i18n registriert. Englisch in npcLines.en.js: gleiche Schlüssel, gleiche Anzahl Zeilen je Liste.
// Platzhalter: {player} Name des Helden · {name} Sprecher · {other} andere Figur · {mount} Reittier · {text} Erinnerung
//              {source} Quelle eines Gerüchts · {building} Bauwerk · {level} Stufe · {quest} Auftrag · {title} Ereignis
// Gespräche (chat.*) sind Dreierfolgen [A, B, A].
export default {
  greet: {
    distrustful: [
      'Hm. Du schon wieder.',
      'Ich hab zu tun. Sag, was du willst, oder geh weiter.',
      'Ich trau dir noch nicht über den Weg, das sag ich dir offen.',
      'Halt Abstand von meiner Arbeit, ja?',
      'Man hört so einiges über dich. Nicht alles davon gefällt mir.',
      'Du bist nicht der Erste, der hier große Töne spuckt.',
    ],
    stranger: [
      'Grüß dich, Fremder.',
      'Ein neues Gesicht in Hallstein? Willkommen.',
      'Tag. Suchst du jemanden?',
      'Pass auf die Glut auf den Stufen auf, Wanderer.',
      'Neu hier? Am Ratsfeuer bekommst du die besten Auskünfte.',
      'Seid gegrüßt. Viel los heute, was?',
      'Hm? Ach so, guten Tag.',
    ],
    acquaintance: [
      'Ah, du bist es! Schön, dich zu sehen.',
      'Na, {player}? Wieder zurück aus den Wendelauen?',
      'Grüß dich! Was gibt es Neues draußen?',
      'Da ist ja unser Wanderer. Alles heil geblieben?',
      'Gut, dass du vorbeischaust.',
      'Hallo {player}! Du kennst dich hier ja langsam aus.',
      'Ich hab schon gehört, dass du wieder in der Stadt bist.',
    ],
    confidant: [
      '{player}! Komm her, ich hab dir was zu erzählen.',
      'Ah, genau dich wollte ich sehen.',
      'Schön, dass du da bist. Mit dir redet es sich leichter.',
      'Da bist du ja! Ich hab mir schon Gedanken gemacht.',
      'Mein liebster Gast auf dem Platz!',
      'Für dich hab ich immer einen Moment übrig.',
    ],
    friend: [
      '{player}, mein Freund! Wie gut, dich zu sehen!',
      'Da ist ja mein Lieblingsheld!',
      'Ohne dich wäre Hallstein nur halb so lebendig.',
      'Komm, setz dich kurz zu mir. Du hast es dir verdient.',
      'Wenn ich dich sehe, wird der Tag gleich besser.',
      'He, {player}! Ich hab dir was aufgehoben.',
      'Gut, dass du heil zurück bist, Freund.',
    ],
    sworn_ally: [
      '{player}! Für dich würde ich durchs Feuer gehen.',
      'Mein Herz ist leichter, sobald du durchs Tor kommst.',
      'Was immer du brauchst, du musst es nur sagen.',
      'Ganz Hallstein weiß, was es dir verdankt. Ich zuerst.',
      'Da ist ja meine rechte Hand!',
      'Ich habe auf dich gewartet, alter Freund.',
    ],
  },

  phase: {
    morning: [
      'Der Morgen riecht nach Tau und Asche.',
      'Früh auf den Beinen, so mag ich das.',
      'Die Sonne kriecht über die Mauer. Zeit für die Arbeit.',
      'Ein frischer Morgen. Mal sehen, was er bringt.',
      'Der erste Rauch steigt schon aus den Kaminen.',
      'Guten Morgen! Hast du schon gefrühstückt?',
    ],
    midday: [
      'Mittag, und der Markt brummt.',
      'Die Sonne steht hoch, die Arbeit auch.',
      'Ein Stück Brot und weiter geht es.',
      'Zur Mittagszeit ist jeder Platz am Brunnen besetzt.',
      'Der halbe Tag ist geschafft.',
      'So viel Betrieb heute! Hallstein lebt.',
    ],
    evening: [
      'Feierabend! Das Ratsfeuer ruft.',
      'Der Abend wird kühl. Gut, dass das Feuer brennt.',
      'Jetzt ein warmer Eintopf, und alles ist gut.',
      'Die Lampen gehen an. Hallstein wird gemütlich.',
      'Abends erzählt man sich die besten Geschichten.',
      'Die Schatten werden lang. Bleib nicht zu lange draußen.',
    ],
    night: [
      'Nachts ist Hallstein so still, dass man den Wind hört.',
      'Die Fackeln am Tor brennen. Gut so.',
      'Spät noch unterwegs, Wanderer?',
      'Die Sterne stehen klar über den Wendelauen.',
      'Wer jetzt noch wach ist, hat entweder Wache oder Sorgen.',
      'Leise, die meisten schlafen schon.',
    ],
  },

  chrono: {
    early_morning: [
      'Morgenstund hat Glut im Mund!',
      'Die besten Stunden sind vor dem Mittag.',
      'Ich war schon wach, bevor der Hahn es wusste.',
      'Wer früh anfängt, hat abends Ruhe.',
    ],
    early_evening: [
      'Ich bin müde. Bald geht es ins Bett.',
      'Für mich ist der Tag fast vorbei.',
      'Mir fallen schon die Augen zu.',
      'Noch ein Becher Tee, dann ab unter die Decke.',
    ],
    night_morning: [
      'Zu früh… viel zu früh.',
      'Sprich leise, ich bin noch nicht ganz wach.',
      'Der Morgen ist nichts für mich. Frag mich nach Sonnenuntergang wieder.',
      'Hat jemand Kräutertee? Starken?',
    ],
    night_evening: [
      'Jetzt werd ich erst richtig wach.',
      'Die Nacht ist jung!',
      'Abends läuft mir die Arbeit am besten von der Hand.',
      'Wenn die anderen schlafen gehen, fängt mein Tag erst an.',
    ],
  },

  weather: {
    rain_brave: [
      'Ein bisschen Regen schreckt in Hallstein niemanden ab.',
      'Regen wäscht die Asche von den Dächern. Soll mir recht sein.',
      'Nass werde ich so oder so. Weiter geht es.',
      'Der Regen tut den Feldern gut.',
    ],
    rain_timid: [
      'Schnell unter ein Dach, bei dem Wetter holt man sich den Tod!',
      'Meine Stiefel sind schon wieder durchgeweicht.',
      'Hoffentlich hört das bald auf.',
      'Bei dem Regen bleibt man besser am Feuer.',
    ],
    storm_brave: [
      'Lass es nur donnern. Die Mauern halten.',
      'Ein ordentlicher Sturm! Da weiß man, dass man lebt.',
      'Haltet die Fackeln trocken!',
      'Blitz und Donner, und trotzdem bleibe ich auf meinem Posten.',
    ],
    storm_timid: [
      'Habt ihr den Blitz gesehen? Ich geh lieber rein.',
      'So ein Unwetter macht mir Angst.',
      'Hoffentlich trifft der Blitz nicht die Scheune.',
      'Ich zähle die Sekunden zwischen Blitz und Donner. Zu wenige.',
    ],
    ash_brave: [
      'Glutstaub in der Luft. Tuch vor den Mund und weiter.',
      'Die Asche kommt wieder. Wir kennen das.',
      'Glutstaub hält mich nicht von der Arbeit ab.',
      'Asche auf den Dächern. Morgen wird gefegt.',
    ],
    ash_timid: [
      'Der Glutstaub brennt in den Augen.',
      'Wenn die Asche fällt, kommen die Welken näher.',
      'Ich hab Angst, wenn der Himmel so grau wird.',
      'Mach die Fensterläden zu, der Staub kommt überall rein.',
    ],
    clear: [
      'Was für ein klarer Himmel!',
      'So ein Tag lässt einen die Asche fast vergessen.',
      'Die Sonne meint es gut mit uns.',
      'Bei dem Wetter sieht man bis zu den Hügeln.',
      'Endlich mal kein Staub in der Luft.',
    ],
    forge_rain: [
      'Verdammter Regen. Wenn Feuchtigkeit ans Eisen kommt, rostet der beste Stahl!',
      'Bei dem Wetter muss die Esse doppelt heizen.',
      'Deckt das Erz ab, sonst rostet es uns weg!',
    ],
    farm_rain: [
      'Regen! Das Korn wird es mir danken.',
      'Die Felder trinken sich satt.',
      'Bei dem Regen brauch ich heute nicht zu gießen.',
    ],
  },

  trait: {
    diligent: [
      'Erst die Arbeit, dann das Feuer.',
      'Wenn ich das heute noch fertig bekomme, schlaf ich gut.',
      'Ordnung ist das halbe Handwerk.',
      'Keine Zeit für Pausen, es gibt zu viel zu tun.',
      'Gute Arbeit braucht Geduld.',
    ],
    lazy: [
      'Ach, das hat bestimmt noch bis morgen Zeit.',
      'Nur noch ein kleines Päuschen…',
      'Wer zu viel arbeitet, vergisst zu leben.',
      'Hat jemand gesehen, wo ich meine Arbeit hingelegt hab?',
    ],
    social: [
      'Weißt du, was ich heute schon alles gehört hab?',
      'Ohne Gesellschaft ist der Tag nur halb so schön.',
      'Ich muss gleich mal zu den anderen ans Feuer.',
      'Man sollte öfter miteinander reden.',
      'Die besten Neuigkeiten hört man am Brunnen.',
    ],
    shy: [
      'Hm. Ich bleib lieber für mich.',
      'Zu viele Leute auf dem Platz heute.',
      'Ruhe ist auch was wert.',
      'Ich rede nicht viel. Aber ich hör gut zu.',
    ],
    curious: [
      'Was das wohl ist, da hinten am Tor?',
      'Ich frag mich, wie es hinter den Hügeln aussieht.',
      'Hast du etwas Neues gefunden da draußen? Erzähl!',
      'Jeder Stein hier hat eine Geschichte. Ich will sie alle kennen.',
      'Wie funktioniert eigentlich so eine Runen-Station?',
    ],
    brave: [
      'Sollen die Welken nur kommen.',
      'Angst ist was für Leute ohne Schild.',
      'Ich hab schon Schlimmeres gesehen als ein paar Glutbrüter.',
      'Wenn es drauf ankommt, stehe ich vorne.',
    ],
    timid: [
      'Hast du das gehört? Ach, nur der Wind.',
      'Ich geh nicht gern allein vor die Mauern.',
      'Hoffentlich bleibt es heute ruhig.',
      'Bei jedem Geräusch zuck ich zusammen.',
    ],
  },

  wounded: {
    healer: [
      'Bei den Wurzeln, du blutest ja! Komm sofort zu mir!',
      'So kommst du mir nicht wieder vors Tor. Setz dich, ich verbinde das.',
      'Wer hat dich denn so zugerichtet? Komm her, schnell.',
      'Deine Wunden sehen übel aus. Ich hab Salbe bereit.',
      'Erst heilen, dann weiterkämpfen. Keine Widerrede.',
    ],
    friend: [
      'Du siehst furchtbar aus! Geh zu Maren, sofort!',
      'Bei den Sternen, {player}, du bist ja ganz zerschunden!',
      'Setz dich erst mal. Hallstein braucht dich heil.',
      'Das sieht schlimm aus. Soll ich Maren holen?',
      'Pass auf dich auf, Freund. Wir brauchen dich noch.',
    ],
    any: [
      'Ihr seht übel zugerichtet aus.',
      'Die Heilerin ist dort drüben, bei den Kräuterbeeten.',
      'Hat es dich draußen erwischt?',
      'Du solltest dich lieber ausruhen.',
    ],
  },

  mount: {
    expert: [
      'Was für ein edles Tier! {mount} hat eine prächtige Haltung.',
      'Sieh dir diese Flanken an. {mount} ist gut im Futter.',
      'Lass mich mal die Hufe von {mount} prüfen, wenn du Zeit hast.',
      '{mount} trägt dich gut. Man sieht, dass ihr einander vertraut.',
      'Ein Prachtexemplar. Woher hast du {mount}?',
    ],
    child: [
      'Darf ich {mount} nachher streicheln? Bitte!',
      'Boah, {mount} ist ja riesig!',
      'Wenn ich groß bin, will ich auch so ein Tier!',
      'Kann {mount} schneller rennen als der Wind?',
    ],
    curious: [
      'Ein schönes Reittier hast du da.',
      'Woher kommt denn {mount}?',
      'So ein Tier sieht man in Hallstein nicht alle Tage.',
      'Beißt {mount}? Ich frag nur.',
    ],
  },

  mem: {
    received_gift: [
      'Dein Geschenk von neulich hat mir den Tag versüßt. Danke nochmal!',
      'Ich denk noch oft an deine Gabe. Das war lieb von dir.',
      'Du hast mir wirklich eine Freude gemacht neulich.',
      'Dass du an mich gedacht hast, vergess ich nicht.',
    ],
    crisis_defended: [
      'Dass du „{title}“ abgewehrt hast, vergisst dir in Hallstein niemand!',
      'Seit der Sache mit „{title}“ schlafe ich wieder ruhiger.',
      'Ohne dich wäre „{title}“ übel ausgegangen.',
      'Alle reden noch davon, wie du bei „{title}“ eingegriffen hast.',
    ],
    incident_failed: [
      '„{title}“ hat uns schwer getroffen. Beim nächsten Mal müssen wir besser vorbereitet sein.',
      'Nach „{title}“ müssen wir einiges wieder aufbauen.',
      'Das mit „{title}“ liegt mir noch im Magen.',
    ],
    quest_heroics: [
      'Ich hab gehört, du hast „{quest}“ erledigt. Großartig!',
      '„{quest}“ ist geschafft? Ganz Hallstein spricht davon.',
      'Dank dir ist „{quest}“ endlich erledigt.',
      'Du und „{quest}“ – das wird in der Chronik stehen.',
    ],
    building_upgraded: [
      'Hast du gesehen? {building} ist jetzt auf Stufe {level}!',
      '{building} wird immer prächtiger. Stufe {level}!',
      'Seit {building} ausgebaut ist, läuft hier alles besser.',
      'Die neue Stufe von {building} kann sich sehen lassen.',
    ],
    player_wounded: [
      'Letztens kamst du ganz zerschunden zurück. Pass besser auf dich auf.',
      'Ich hab mir Sorgen gemacht, als du verletzt heimkamst.',
      'Geht es deinen Wunden besser?',
    ],
    admired_mount: [
      'Ich muss immer noch an {mount} denken. Was für ein Tier!',
      'Bringst du {mount} mal wieder mit?',
      'Seit ich {mount} gesehen hab, träume ich vom Reiten.',
    ],
    friendly_chat: [
      'Unser Gespräch neulich hat mir gutgetan.',
      'Ich hab noch lange über das nachgedacht, was du erzählt hast.',
      'Schön, dass wir neulich mal in Ruhe reden konnten.',
    ],
    talked_player: [
      'Du kommst ja öfter vorbei. Das gefällt mir.',
      'Schon wieder auf ein Wort? Gern.',
      'Mit dir red ich gern.',
    ],
    weather_event: [
      'Das Unwetter neulich hat ganz schön was angerichtet.',
      'Nach dem letzten Sturm mussten wir drei Dächer flicken.',
      'Ich hoffe, so ein Wetter kommt nicht so bald wieder.',
    ],
    masterpiece: [
      'Hast du das Meisterstück in {building} gesehen? Unglaublich!',
      'Ein echtes Meisterstück, hier in Hallstein. Wer hätte das gedacht.',
      'Seit dem Meisterstück in {building} sind alle stolz wie die Gockel.',
    ],
    boss_defeated: [
      'Man erzählt, du hast {boss} besiegt! Stimmt das?',
      '{boss} ist gefallen? Dann wird es draußen ein wenig sicherer.',
      'Die Kunde von {boss} ist bis an den Brunnen gedrungen.',
    ],
    player_levelup: [
      'Du wirkst stärker als noch vor ein paar Tagen.',
      'Man sieht dir an, dass du einiges gelernt hast.',
      'Jeder Kampf macht dich zäher, was?',
    ],
  },

  // Wie eine Erinnerung im Gedächtnis steht (Ich-Form der Figur). Für Admin, Dialogfenster und Klatsch.
  memtext: {
    talked_player: 'Hat sich Zeit für ein Gespräch mit mir genommen.',
    friendly_chat: 'Hatte ein warmherziges Gespräch über das Leben in Hallstein.',
    quest_heroics: 'Hat „{quest}“ für unsere Gemeinschaft vollendet.',
    building_upgraded: '{building} wurde auf Stufe {level} ausgebaut.',
    crisis_defended: 'Hallstein wurde gegen „{title}“ verteidigt.',
    incident_failed: '„{title}“ hat {building} schwer getroffen.',
    weather_event: 'Ein {weather} zog über Hallstein hinweg.',
    player_wounded: 'Sah dich schwer verletzt zurückkehren und sorgte sich.',
    admired_mount: 'Bewunderte dein Reittier „{mount}“.',
    received_gift: 'Bekam von dir „{gift}“ geschenkt.',
    received_gift_loved: 'Bekam von dir „{gift}“ – genau das, was ich liebe.',
    masterpiece: 'In {building} wurde ein Meisterstück vollendet.',
    boss_defeated: '{boss} wurde besiegt.',
    player_levelup: 'Du bist stärker geworden (Stufe {level}).',
    hearsay: '{source} erzählte mir: {text}',
    weather_names: { rain: 'Regenguss', storm: 'schweres Unwetter', ash: 'Ascheregen' },
  },

  gossip: {
    intro: [
      'Hast du schon gehört? {text}',
      'Unter uns: {text}',
      'Man erzählt sich, {text}',
      'Weißt du das Neueste? {text}',
      'Ganz frisch vom Brunnen: {text}',
      'Sag es nicht weiter, aber: {text}',
    ],
    from: [
      '{source} hat mir erzählt: {text}',
      'Von {source} weiß ich: {text}',
      '{source} meinte vorhin: {text}',
      'Wenn man {source} glauben darf: {text}',
    ],
  },

  tie: {
    friend: [
      '{other} und ich halten zusammen, egal was kommt.',
      'Hast du {other} heute schon gesehen?',
      'Auf {other} ist immer Verlass.',
      'Ich muss nachher noch bei {other} vorbei.',
      'Ohne {other} wäre der Tag nur halb so lustig.',
      '{other} hat mir heute früh schon geholfen.',
    ],
    near_friend: [
      'He, {other}! Gut, dich zu sehen!',
      'Na, {other}, alles im Lot?',
      '{other}, nachher ans Feuer?',
      'Schau mal, {other} ist auch da!',
    ],
    rival: [
      '{other} meint wieder, alles besser zu wissen.',
      'Sprich mir bloß nicht von {other}.',
      'Wenn {other} so weitermacht, gibt es Ärger.',
      'Ich hab gehört, was {other} über mich erzählt. Pah!',
      '{other} soll erst mal vor der eigenen Tür kehren.',
    ],
    near_rival: [
      'Ach, {other}. Natürlich.',
      'Guck nicht so, {other}.',
      'Hmpf. {other} ist auch hier.',
    ],
    family: [
      'Hast du {other} gesehen? Ich mach mir immer Sorgen.',
      '{other} ist mein Ein und Alles.',
      'Wenn {other} heimkommt, koche ich was Gutes.',
    ],
  },

  needs: {
    warmth: [
      'Ah, die Wärme des Feuers tut gut.',
      'Meine Finger sind ganz klamm.',
      'Draußen treibt der Wind, aber hier ist es behaglich.',
      'Ein paar Minuten am Feuer, dann geht es wieder.',
      'Brr, der Wind kommt heute direkt aus den Hügeln.',
    ],
    warmth_storm: [
      'Nur weg aus dem Wetter!',
      'Hier am Feuer bin ich sicher.',
      'Bis das Unwetter vorbei ist, rühr ich mich nicht.',
    ],
    social: [
      'Ein warmer Eintopf am Ratsfeuer gibt neue Kraft!',
      'Schön, dass wir in Hallstein zusammenhalten.',
      'Wer erzählt heute die erste Geschichte?',
      'Rückt mal zusammen, da passt noch jemand hin.',
      'Ach, tut das gut, mal wieder zu plaudern.',
    ],
    rest: [
      'Nur einen Moment die Beine ausruhen…',
      'Gleich geht es mit frischer Kraft weiter.',
      'Meine Knochen sind heute schwer wie Granit.',
      'Kurz die Augen schließen…',
      'Ein bisschen Ruhe hab ich mir verdient.',
    ],
    sleep: [
      'Gute Nacht, Hallstein.',
      'Ab ins Bett. Morgen wird ein langer Tag.',
      'Ich bin hundemüde.',
      'Schlaft gut, ihr alle.',
    ],
    hungry: [
      'Mir knurrt der Magen.',
      'Ist noch was vom Brot übrig?',
      'Ich könnte einen ganzen Kessel Eintopf essen.',
    ],
  },

  gather: [
    'Lang lebe Hallstein!',
    'Auf das Licht und die wiedererwachte Wildnis!',
    'Alle ans Feuer! Heute wird gefeiert!',
    'Auf unseren Wanderer!',
    'So viele Gesichter am Feuer. Das tut gut.',
    'Hebt die Becher, Freunde!',
  ],

  masterpiece: [
    'Dieses Meisterstück verlangt vollkommene Hingabe…',
    'Jeder Arbeitsschritt muss perfekt sitzen!',
    'Bald ist das Meisterwerk für Hallstein vollendet!',
    'Nicht stören, ich bin gleich so weit.',
    'Das wird das Beste, was ich je gemacht hab.',
    'Noch ein Feinschliff… noch einer…',
  ],

  // Wenn eine Werkstatt-Aufgabe beginnt, nach Ablaufkette (chainId) der Figur
  work: {
    forge_cycle: [
      'Die Esse muss weißglühend sein, sonst wird das nichts.',
      'Hörst du den Klang? So klingt guter Stahl.',
      'Noch drei Schläge, dann ins Wasser.',
      'Funken fliegen, Arbeit gedeiht.',
      'Kohle nachlegen! Die Glut wird schwach.',
    ],
    lumber_cycle: [
      'Eiche spaltet sich schwer, aber sie hält ewig.',
      'Hau ruck! Noch ein Stamm.',
      'Gerade gewachsen, gerade gesägt.',
      'Ich riech das Harz bis in den Schlaf.',
      'Wer Holz hackt, friert zweimal nicht.',
    ],
    mason_cycle: [
      'Stein lügt nicht. Ein schlechter Schlag, und er bricht.',
      'Gerade Kante, sauberer Stoß.',
      'Granit aus der Hallgrub. Besser gibt es keinen.',
      'Das Lot sagt die Wahrheit.',
      'Staub in den Augen, Stolz im Herzen.',
    ],
    healer_cycle: [
      'Silbermoos für die Wunden, Kamille für die Nerven.',
      'Fein mörsern, sonst wirkt es nicht.',
      'Die Phiolen sind gefüllt. Hoffentlich braucht sie keiner.',
      'Ein Tropfen zu viel, und es wird bitter.',
      'Die Kräuter riechen heute besonders kräftig.',
    ],
    druid_cycle: [
      'Wachst, ihr Kleinen, wachst.',
      'Die Wurzeln flüstern, wenn man genau hinhört.',
      'Unter dem Glasdach atmet die Natur.',
      'Klares Wasser, gute Erde, viel Geduld.',
      'Diese Knospe wird bald aufgehen.',
    ],
    market_cycle: [
      'Tränke! Schriftrollen! Ehrliches Glück!',
      'Zwei Kisten fehlen noch auf der Liste…',
      'Feinste Ware aus den Wendelauen!',
      'Lust auf ein kleines Spiel, Wanderer?',
      'Jede Münze zählt in diesen Zeiten.',
    ],
    tavern_cycle: [
      'Das Fass ist frisch angestochen!',
      'Wer Durst hat, kommt zu uns.',
      'Der Eintopf braucht noch eine Prise Salz.',
      'Krüge spülen, Tische wischen, lächeln.',
      'Heute Abend wird es voll, ich spür es.',
    ],
    stables_cycle: [
      'Ruhig, mein Guter. Ganz ruhig.',
      'Frisches Heu und klares Wasser für alle.',
      'Dieses Fell glänzt wie poliertes Kupfer.',
      'Hufe auskratzen, dann gibt es Hafer.',
      'Ein Tier spürt, ob du es gut meinst.',
    ],
    guard_cycle: [
      'Die Straße liegt ruhig. Noch.',
      'Augen auf, Schilde hoch.',
      'Kein Schatten kommt an diesem Tor vorbei.',
      'Ablösung kommt bald. Bis dahin wird nicht gegähnt.',
      'Wer da? Ach, du bist es.',
    ],
    bastion_cycle: [
      'Die Zinnen sind bemannt, die Fackeln brennen.',
      'Von hier oben sieht man jeden, der kommt.',
      'Für Hallstein und die Wendelauen!',
      'Der Hauptmann kann sich auf uns verlassen.',
      'Wind von Norden. Riecht nach Asche.',
    ],
    farm_cycle: [
      'Die Ähren stehen voll.',
      'Satte Tiere, ruhiger Hof.',
      'Ein guter Pflug ist die halbe Ernte.',
      'Wenn das Wetter hält, wird es ein gutes Jahr.',
      'Wasser für Korn und Vieh!',
    ],
    plantation_cycle: [
      'Diese Beeren sind fast reif.',
      'Ein sauberer Schnitt verdoppelt die nächste Ernte.',
      'Die Reben klettern schneller, als ich gucken kann.',
      'Süß und saftig, so muss das sein.',
      'Wer pflanzt, glaubt an morgen.',
    ],
    curious_child: [
      'Boah, schau mal, wie hoch die Funken fliegen!',
      'Gibt es heute wieder Honiggebäck?',
      'Hörst du das Summen aus dem Stein?',
      'Ich will auch mal ein Abenteuer erleben!',
      'Wetten, ich kann schneller rennen als du?',
    ],
    elder_walk: [
      'Hallstein schreibt jede Woche ein neues Kapitel.',
      'Alte Zeichen… und doch erwachen sie wieder.',
      'Solange dieses Feuer brennt, bleibt Hallstein standhaft.',
      'In meiner Jugend war hier alles anders.',
      'Man muss die Vergangenheit kennen, um das Morgen zu verstehen.',
    ],
    scout_cycle: [
      'Frische Fährten im Norden.',
      'Der Wind dreht. Das bedeutet Ärger.',
      'Wer hinauszieht, sollte wissen, was ihn erwartet.',
      'Ich hab Spuren gesehen, die nicht von Wölfen stammen.',
      'Die Runen flirren heute ruhig. Gutes Zeichen.',
    ],
    chronicler_cycle: [
      'Jede Tat verdient einen Platz in der Chronik.',
      'Wie schreibt man eigentlich „Glutbrut“ richtig?',
      'Erzählt mir, was ihr draußen gesehen habt!',
      'Die Tinte wird knapp. Und die Geschichten werden mehr.',
      'Eines Tages liest jemand, was wir heute erlebt haben.',
    ],
  },

  // Zweier-Gespräche zwischen Bewohnern (A, B, A)
  chat: {
    rival: [
      ['Na, wieder schneller geredet als gearbeitet?', 'Kümmere dich um dein eigenes Werkzeug. Meins hält wenigstens!', 'Hmpf. Wir werden ja sehen, wessen Werk den Winter übersteht.'],
      ['Du stehst mir im Licht.', 'Dann geh doch woanders hin.', 'Ich war zuerst hier, das weißt du genau.'],
      ['Schöne Arbeit hast du da gemacht. Für einen Anfänger.', 'Wenigstens arbeite ich, statt nur zu reden.', 'Das werden wir ja sehen.'],
      ['Hast du wieder meine Werkzeuge genommen?', 'Als ob ich deinen Kram anrühren würde!', 'Irgendwer hat es getan. Und du warst in der Nähe.'],
      ['Man hört, du hast gestern wieder geprahlt.', 'Man hört viel, wenn man den ganzen Tag lauscht.', 'Pah. Ich hab Besseres zu tun.'],
    ],
    close: [
      ['Wie lief deine Schicht heute? Du siehst zufrieden aus.', 'Besser als letzte Woche! Hallstein blüht langsam auf.', 'Darauf trinken wir nachher einen heißen Becher.'],
      ['Hast du gesehen, wie sicher die Gassen geworden sind?', 'Ja. Seit der Wanderer die Wege freihält, atmen alle auf.', 'Schön, dass wir das zusammen erleben.'],
      ['Ich hab dir ein Stück Brot aufgehoben.', 'Du bist ein Schatz. Ich hatte noch gar nichts.', 'Dachte ich mir. Iss, bevor es kalt wird.'],
      ['Weißt du noch, letzten Winter?', 'Wie könnte ich das vergessen. Wir haben kaum Holz gehabt.', 'Und trotzdem sind wir noch hier. Zusammen.'],
      ['Du siehst müde aus. Alles in Ordnung?', 'Nur eine lange Nacht. Nichts, was ein Tee nicht heilt.', 'Dann setz ich gleich Wasser auf.'],
      ['Kommst du heute Abend ans Feuer?', 'Wenn du die Geschichte vom Bären erzählst, sicher.', 'Abgemacht. Aber diesmal mit mehr Bär.'],
    ],
    neutral: [
      ['Guten Tag! Alles ruhig bei dir drüben?', 'Ruhig genug zum Arbeiten und genug zu tun für zwei.', 'Melde dich, wenn du eine helfende Hand brauchst.'],
      ['Der Wind dreht heute wieder aus den Wendelauen.', 'Solange er keinen Glutstaub bringt, soll es mir recht sein.', 'Wohl wahr. Bleib wachsam!'],
      ['Weißt du, ob der Händler heute neue Ware hat?', 'Tamsin hat was von Kisten aus dem Tal erzählt.', 'Dann schau ich nachher mal vorbei.'],
      ['Ganz schön was los auf dem Platz heute.', 'Kein Wunder, bei dem Wetter.', 'Hauptsache, es bleibt friedlich.'],
      ['Hast du den Hauptmann heute schon gesehen?', 'Der steht am Nordtor, wie immer.', 'Dann weiß ich ja, wo ich ihn finde.'],
      ['Wie geht es deiner Familie?', 'Gut, danke. Alle gesund.', 'Das ist in diesen Zeiten viel wert.'],
      ['Riechst du das? Elise kocht wieder.', 'Mein Magen hat es schon vor dir bemerkt.', 'Dann bis gleich in der Taverne.'],
      ['Die Mauer im Westen sieht besser aus als letzte Woche.', 'Voran und Boran haben sich ausnahmsweise mal nicht gestritten.', 'Ein Wunder! Das muss ins Tagebuch.'],
    ],
    evening: [
      ['Der Tag war lang.', 'Jeder Tag ist lang, wenn man ihn richtig nutzt.', 'Da hast du recht. Komm, ans Feuer.'],
      ['Schau, die ersten Sterne.', 'Über den Wendelauen funkeln sie am schönsten.', 'Dann ist es Zeit für eine Geschichte.'],
      ['Noch einen Becher?', 'Einen noch. Aber nur einen.', 'Das sagst du jeden Abend.'],
      ['Hörst du, wie still es wird?', 'Das ist das schönste Geräusch von Hallstein.', 'Ja. Frieden.'],
    ],
    weather: [
      ['Was für ein Wetter!', 'Ich bin bis auf die Knochen nass.', 'Komm, das Feuer trocknet alles.'],
      ['Meinst du, der Sturm hält lange?', 'Bis morgen früh bestimmt.', 'Dann binde ich die Fensterläden fest.'],
      ['Die Asche liegt wieder auf allen Dächern.', 'Morgen wird gefegt. Wieder mal.', 'Irgendwann hört das auf. Ganz bestimmt.'],
    ],
    gossip: [
      ['Hast du schon gehört? {text}', 'Wirklich? Das gibt dem ganzen Dorf neuen Mut!', 'Ganz meine Rede. Erzähl es ruhig weiter.'],
      ['Das Neueste vom Brunnen: {text}', 'Na so was! Das muss ich gleich den anderen sagen.', 'Aber du hast es nicht von mir!'],
      ['Unter uns: {text}', 'Ich hab so was schon geahnt.', 'Wir werden sehen, was daraus wird.'],
      ['Stell dir vor: {text}', 'Nein! Wer hätte das gedacht?', 'Ich. Ich hab es gedacht.'],
    ],
    player: [
      ['Hast du {player} heute schon gesehen?', 'Vorhin am Tor. Kam gerade aus den Wendelauen.', 'Gut. Ich mache mir immer Sorgen, wenn jemand da draußen ist.'],
      ['Ich glaube, {player} meint es ernst mit Hallstein.', 'Das glaube ich auch. Man sieht es an den Taten.', 'Dann sollten wir helfen, wo wir können.'],
      ['Was hältst du von {player}?', 'Ein bisschen still, aber verlässlich.', 'Mehr kann man nicht verlangen.'],
    ],
  },

  // Antworten auf „Plaudern“ im Dialogfenster
  talk: {
    gossip: [
      'Übrigens, hast du schon mitbekommen? {text}',
      'Ich muss dir was erzählen: {text}',
      'Weißt du, was ich gehört hab? {text}',
    ],
    memory: [
      'Ich denk oft daran: {text}',
      'Weißt du noch? {text}',
      'Das geht mir nicht aus dem Kopf: {text}',
    ],
    tie: [
      'Hast du {other} in letzter Zeit gesehen? Wir sind {label}, weißt du.',
      'Mit {other} verbindet mich viel. {label}, so nennen sie uns.',
      'Frag ruhig {other} nach mir. Wir sind {label}.',
    ],
    rival: [
      '{other}? Frag mich lieber nicht. Wir sind nicht gerade Freunde.',
      'Wenn du {other} siehst: Ich hab keine Zeit für Streit.',
    ],
    habit: [
      '{habit} So bin ich eben.',
      'Du willst wissen, wie mein Tag aussieht? {habit}',
      'Ach, ich bin ein Gewohnheitstier. {habit}',
    ],
    closing: [
      'Schön, dass du dir Zeit für ein Wort nimmst.',
      'Es tut gut, wenn jemand Anteil an unserem Alltag nimmt.',
      'Komm bald wieder vorbei.',
      'Danke fürs Zuhören.',
      'Mit dir redet es sich leicht.',
    ],
  },

  // Allgemeines Murmeln, wenn für die Figur sonst nichts passt
  ambient: [
    'Hast du heute Nacht die Glocke gehört?',
    'Holz fürs Feuer. Immer Holz fürs Feuer.',
    'Pass auf die Glutasche auf den Stufen auf.',
    'Auf der Nordstraße sollen die Toten seltener geworden sein.',
    'Hallstein steht. Das allein ist schon viel.',
    'Morgen wird besser. Muss es ja.',
    'Wo hab ich nur meinen Beutel gelassen…',
    'Noch so ein Tag, und ich brauch neue Stiefel.',
  ],

  // Eigene Sätze je Figur: idle (vor sich hin), player (zum Helden)
  npc: {
    aldric: {
      idle: ['Stahl muss glühen, bevor er singt.', 'Darin! Der Blasebalg schläft wieder!', 'Bring mir Stahl, keine Geschichten.', 'Das Eisen aus den alten Minen ist das beste.', 'Eine Klinge ist nur so gut wie ihre Härtung.', 'Mein Hammer und ich, wir verstehen uns ohne Worte.'],
      player: ['Was du nicht brauchst, zerleg ich dir zu Schrott.', 'Zeig mal deine Klinge. Hm. Die braucht Liebe.', 'Wenn du gutes Erz findest, bring es mir.', 'Deine Rüstung hat schon bessere Tage gesehen.'],
    },
    darin: {
      idle: ['Gleichmäßig Luft zufächeln… gleichmäßig…', 'Meisterin Hedda sagt, ich hab bald den Bogen raus.', 'Meine Arme brennen, aber das gehört dazu.', 'Eines Tages schmiede ich mein eigenes Schwert.', 'Ich hab heute nur einmal den Hammer fallen lassen!'],
      player: ['Brauchst du was aus der Schmiede? Hedda ist gleich da.', 'Wie fühlt sich so eine Klinge im echten Kampf an?', 'Ich hab gehört, du kämpfst gegen Glutbrut. Wahnsinn.'],
    },
    mirela: {
      idle: ['Tränke! Schriftrollen! Glück, versiegelt und ehrlich!', 'Lust auf ein kleines Spiel?', 'Die Würfel sind heute warm. Ein gutes Zeichen.', 'Wer nichts wagt, der nichts gewinnt.', 'Hm, die Rechnung geht nicht auf. Noch mal zählen.', 'Glück ist eine Ware wie jede andere.'],
      player: ['Für dich hab ich heute einen Sonderpreis. Fast.', 'Fühlst du dich glücklich, Wanderer?', 'Ein Schicksalswurf gefällig?', 'Gold glänzt am schönsten, wenn es den Besitzer wechselt.'],
    },
    oda: {
      idle: ['Salbei, Glutwurzel und klares Quellwasser…', 'Aleit hätte das besser gemischt als ich.', 'Möge das Licht jede Wunde schließen.', 'Die Kräuter sind heute besonders kräftig.', 'Wer kommt heute wohl verletzt heim?'],
      player: ['Lass mich deine Wunden ansehen.', 'Du hast die Augen deiner Mutter, weißt du das?', 'Trink genug Wasser da draußen.', 'Brauchst du Heiltränke? Ich hab frische.'],
    },
    senna: {
      idle: ['Die Setzlinge mögen es, wenn man mit ihnen spricht.', 'Hörst du, wie der Hain atmet?', 'Jede geheilte Quelle macht die Wendelauen grüner.', 'Wildkräuter wachsen, wo niemand hinsieht.', 'Ich rieche Regen.'],
      player: ['Wenn du draußen seltene Kräuter siehst, merk dir die Stelle.', 'Die Natur kommt zurück. Dank dir.', 'Pass auf die jungen Triebe auf, wenn du durch den Hain gehst.'],
    },
    bram: {
      idle: ['Tor gesichert. Keine Glutbrut in Sicht.', 'Jede Nacht zähle ich die Köpfe innerhalb der Mauern.', 'Ein Hauptmann schläft, wenn die Wache steht. Nicht früher.', 'Torin! Die westliche Flanke!', 'Die Straße in die Wendelauen bleibt bewacht.'],
      player: ['Wanderer. Gut, dass du da bist.', 'Melde mir, was du draußen siehst.', 'Hallstein ist sicherer, seit du die Wege freihältst.', 'Ich frage nicht, wo du kämpfen gelernt hast. Ich bin nur froh darüber.'],
    },
    torin: {
      idle: ['Schild hoch, Augen offen!', 'Bastion besetzt, Hauptmann!', 'Die Palisaden stehen fest.', 'Ruhige Schicht heute.', 'Ich hab seit drei Nächten nicht richtig geschlafen.'],
      player: ['Halt! Ach, du bist es. Passiere.', 'Draußen ist es gefährlich, vergiss das nicht.', 'Wenn du Hilfe brauchst, sag es dem Hauptmann.'],
    },
    balin: {
      idle: ['Der Met ist heute besonders süß!', 'Ein Krug für dich, ein Krug für mich…', 'Elise, die Fässer! Die Gäste sind durstig!', 'Wer bei mir trinkt, erzählt mir alles. Früher oder später.', 'Das beste Malz kommt aus Gerwins Feldern.'],
      player: ['Für dich steht immer ein Krug bereit!', 'Komm rein, Wanderer, und erzähl, was draußen los ist.', 'Ich kenne jedes Geheimnis in Hallstein. Fast jedes.', 'Ein Gast, der zahlt, ist ein guter Gast. Ein Gast, der erzählt, ist ein besserer.'],
    },
    elise: {
      idle: ['Der Eintopf duftet schon!', 'Niemand sitzt bei uns allein.', 'Noch ein Brot in den Ofen…', 'Veda hat mir ein neues Rezept verraten.', 'Ich hab die Tische dreimal gewischt.'],
      player: ['Hast du heute schon was Warmes gegessen?', 'Setz dich, ich bring dir eine Schale.', 'Du siehst hungrig aus, Wanderer.'],
    },
    kael: {
      idle: ['Eichenholz. Trocken und zäh.', 'Gerader Schnitt, starkes Dach.', 'Das Sägemehl wasch ich abends am Brunnen ab.', 'Jorin hilft mir nachher beim Tragen.', 'Die Säge braucht neues Öl.'],
      player: ['Brauchst du Bauholz? Ich hab genug.', 'Gute Balken halten länger als jedes Versprechen.', 'Wenn du Holz siehst, sag Bescheid.'],
    },
    boran: {
      idle: ['Granit und Basalt, das bricht kein Monster!', 'Voran und seine Pläne. Pah!', 'Ein kräftiger Schlag spaltet jeden Block.', 'Steinmehl trocknet die Kehle aus.', 'Ich klopf den Stein ab. Er sagt mir, wo er bricht.'],
      player: ['Du hast kräftige Arme. Willst du mal hauen?', 'Nichts gegen Pläne, aber Stein will gefühlt werden.', 'Hör nicht auf Voran. Hör auf den Stein.'],
    },
    voran: {
      idle: ['Kein Haarbreit Spielraum, sonst trägt der Bogen nicht.', 'Boran hat schon wieder schief gehauen.', 'Ich habe neue Baupläne gezeichnet.', 'Mit echten Schlusssteinen hält ein Gewölbe Jahrhunderte.', 'Wir brauchen mehr Werkstein.'],
      player: ['Ein Bau ist nur so gut wie sein Plan.', 'Wenn du Hallstein ausbaust, frag mich vorher.', 'Siehst du diesen Bogen? Mathematik in Stein.'],
    },
    garrick: {
      idle: ['Ruhig, mein Schimmel… gutes Tier.', 'Die Ställe sind bereit für den Ausritt.', 'Lederriemen und Sättel sitzen.', 'Ich erkenne jedes Pferd am Hufschlag.', 'Pim war heute schon dreimal bei den Fohlen.'],
      player: ['Wie geht es deinem Reittier?', 'Ein gutes Tier ist mehr wert als ein gutes Schwert.', 'Bring dein Tier ruhig zu mir, ich seh es mir an.'],
    },
    gerwin: {
      idle: ['Der Boden trägt wieder Früchte!', 'Wind von Westen. Gut fürs Korn.', 'Frisches Korn für ganz Hallstein!', 'Martha, hast du die Säcke gezählt?', 'Wenn das Wetter hält, wird es eine gute Ernte.'],
      player: ['Du isst doch auch Brot? Dann weißt du, wem du danken musst.', 'Halte die Wendelauen sicher, dann ernten wir genug für alle.', 'Ein Bauer sieht das Wetter, bevor es kommt.'],
    },
    martha: {
      idle: ['Braves Tier!', 'Gleich gibt es frisches Heu!', 'Die Tiere fühlen sich hinter unseren Mauern sicher.', 'Ich hab Brot gebacken, wer will?', 'Hm hm hmm… das alte Hirtenlied.'],
      player: ['Möchtest du ein Stück Brot? Frisch aus dem Ofen.', 'Die Kühe mögen dich. Das ist ein gutes Zeichen.', 'Pass auf dich auf, Kind.'],
    },
    veda: {
      idle: ['Süße Trauben und reife Beeren!', 'Diese Reben tragen dieses Jahr doppelt.', 'Elise bekommt die ersten Beeren für ihren Kuchen.', 'Ein Beet ohne Unkraut ist wie ein Lied ohne Pause.', 'Probier mal. Nein, die nicht, die ist noch sauer.'],
      player: ['Magst du Beeren? Nimm dir ruhig welche.', 'Wenn du Samen findest, bring sie mir!', 'Die Plantage gedeiht, weil du die Haine heilst.'],
    },
    lys: {
      idle: ['Ich will später auch mal ausreiten!', 'Hagen sagt, ich darf bald mit auf Patrouille!', 'Komm her, kleiner Hund!', 'Wetten, ich kann höher springen als ein Pferd?', 'Hast du die Glutfunken gesehen? Die tanzen!'],
      player: ['Bist du wirklich ein Held? Ein echter?', 'Erzähl mir von den Monstern! Bitte!', 'Kann ich mitkommen? Nur ein kleines Stück?', 'Ich hab heute einen Käfer gefunden. Willst du ihn sehen?'],
    },
    hesk: {
      idle: ['Die alten Schriften sprachen von dieser Zeit.', 'Solange das Feuer brennt, steht Hallstein.', 'Wo hab ich nur meine Brille…', 'Die Runen erwachen. Ich hab es immer gewusst.', 'Elena schreibt schneller, als ich denken kann.'],
      player: ['Junger Freund, setz dich, ich erzähl dir von früher.', 'Die Erbauer haben mehr hinterlassen als Steine.', 'Deine Mutter war eine kluge Frau. Ist es immer noch.'],
    },
    tobin: {
      idle: ['Wo bleibt Ilka nur wieder?', 'Kräftige Balken für neue Dächer!', 'Hier, Hedda, frisches Holz für deine Esse!', 'Damit uns das Ratsfeuer niemals ausgeht.', 'Meine Ilka ist die beste Späherin weit und breit.'],
      player: ['Danke, dass du meine Ilka heimgebracht hast.', 'Brauchst du eine helfende Hand? Ich pack mit an.', 'Wenn du Ilka draußen siehst, schick sie heim.'],
      missing: ['Ilka? Ilka!', 'Hat jemand meine Tochter gesehen?', 'Sie war doch eben noch hier.', 'Bitte, wenn du Ilka siehst, sag mir Bescheid!'],
    },
    wren: {
      idle: ['Frische Fährten im Norden.', 'Vater macht sich wieder Sorgen. Wie immer.', 'Der Wind riecht nach Asche.', 'Ich kenne jeden Pfad bis zu den Hügelgräbern.', 'Hauptmann Hagen soll die Spuren sehen.'],
      player: ['Danke nochmal, dass du mich gefunden hast.', 'Draußen gibt es Spuren, die dich interessieren könnten.', 'Wenn du nach Norden gehst, nimm den Pfad am Bach.'],
    },
    lyra: {
      idle: ['Mondlicht macht die Essenz klarer.', 'Diese Pilzsporen kreuzen Eigenschaften auf verblüffende Weise.', 'Kristallklar. Perfekt für meine Ansätze.', 'Drei Tropfen, nicht vier. Nie vier.', 'Senna versteht meine Pflanzen fast so gut wie ich.'],
      player: ['Bring mir seltene Blüten, und ich zeige dir, was in ihnen steckt.', 'Neugierig? Gut. Neugier ist der Anfang jeder Alchemie.', 'Nicht anfassen. Das ist… instabil.'],
    },
    theron: {
      idle: ['Vertrauen ist die stärkste Kette.', 'Diese Schimmel haben Feuer im Blut.', 'Wilde Rudel ziehen nach Norden.', 'Gutes Futter, treue Gefährten.', 'Ich hab Bestien gezähmt, vor denen andere fliehen.'],
      player: ['Zeig mir dein Tier. Ich seh sofort, was ihm fehlt.', 'Eine Bestie folgt dir nicht aus Angst, sondern aus Respekt.', 'Wenn du ein wildes Tier zähmen willst, frag mich.'],
    },
    kaelen: {
      idle: ['Das Feuer stirbt nie, solange ein Funke bewahrt wird.', 'Ich spüre den Puls des Geflechts.', 'Der Orden hätte mich nie verstanden.', 'Die Runen-Station summt heute unruhig.', 'Möge das Licht den Rückweg weisen.'],
      player: ['Du trägst etwas Altes in dir. Ich spüre es.', 'Der Orden der Stille hütet mehr, als er zugibt.', 'Wenn das Geflecht ruft, solltest du antworten.'],
    },
    aleit: {
      idle: ['Ich denke oft an die Tage vor dem Riss.', 'Maren hat mir wieder Tee gebracht.', 'Diese Kräuter hat mich mein Vater kennen gelehrt.', 'Manchmal höre ich ihn noch, wenn der Wind dreht.', 'Das Feuer erinnert mich an zu Hause.'],
      player: ['Mein Kind. Pass auf dich auf da draußen.', 'Hast du genug gegessen? Du siehst blass aus.', 'Ich bin so stolz auf dich.', 'Dein Vater wäre stolz auf dich.'],
    },
    elena: {
      idle: ['Jeder Name verdient einen Platz in der Chronik.', 'Gerlach weiß mehr, als er erzählt.', 'Die Tinte ist fast leer.', 'Das muss ich aufschreiben, bevor ich es vergesse.'],
      player: ['Erzähl mir, was du erlebt hast. Für die Chronik.', 'Deine Taten stehen schon auf drei Seiten.', 'Jede gute Geschichte braucht einen Helden.'],
    },
    varek: {
      idle: ['Die Karte der Provinz stimmt nicht mehr.', 'Eine Expedition braucht Vorräte für zwei Wochen.', 'Hagen hält das Tor, ich halte den Blick nach vorn.', 'Westlich des Baches gibt es einen besseren Weg.'],
      player: ['Du kennst die Wendelauen besser als meine Karten.', 'Wenn du eine Expedition planst, komm zu mir.', 'Melde dich, wenn du neue Wege findest.'],
    },
  },
};
