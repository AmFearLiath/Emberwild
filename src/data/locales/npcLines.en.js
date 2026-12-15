// NPC line pool (English) for Hallstein Living Minds. Mirrors npcLines.de.js: same keys, same number of lines per list.
// Placeholders: {player} hero name · {name} speaker · {other} other villager · {mount} mount · {text} memory
//               {source} who spread a rumour · {building} building · {level} level · {quest} quest · {title} event
// Conversations (chat.*) are three-line exchanges [A, B, A].
export default {
  greet: {
    distrustful: [
      'Hm. You again.',
      'I am busy. Say what you want or move along.',
      'I don\'t trust you yet, and I\'ll say so plainly.',
      'Keep your distance from my work, will you?',
      'People say a lot of things about you. Not all of it pleases me.',
      'You\'re not the first to talk big around here.',
    ],
    stranger: [
      'Greetings, stranger.',
      'A new face in Hallstein? Welcome.',
      'Afternoon. Looking for someone?',
      'Mind the embers on the steps, wanderer.',
      'New here? The council fire is the place for news.',
      'Well met. Busy day, isn\'t it?',
      'Hm? Oh. Good day.',
    ],
    acquaintance: [
      'Ah, it\'s you! Good to see you.',
      'Well, {player}? Back from the Wendelauen?',
      'Hello there! What news from outside?',
      'There\'s our wanderer. Still in one piece?',
      'Glad you stopped by.',
      'Hello {player}! You\'re starting to know your way around.',
      'I heard you were back in town.',
    ],
    confidant: [
      '{player}! Come here, I have something to tell you.',
      'Ah, just the person I wanted to see.',
      'Good to have you here. Talking is easier with you.',
      'There you are! I was starting to worry.',
      'My favourite guest on the square!',
      'I always have a moment for you.',
    ],
    friend: [
      '{player}, my friend! So good to see you!',
      'There\'s my favourite hero!',
      'Hallstein would be half as lively without you.',
      'Come, sit with me a moment. You\'ve earned it.',
      'Seeing you makes the day better already.',
      'Hey, {player}! I saved something for you.',
      'Good to have you back safe, friend.',
    ],
    sworn_ally: [
      '{player}! I\'d walk through fire for you.',
      'My heart is lighter the moment you come through the gate.',
      'Whatever you need, you only have to ask.',
      'All of Hallstein knows what it owes you. I most of all.',
      'There\'s my right hand!',
      'I\'ve been waiting for you, old friend.',
    ],
  },

  phase: {
    morning: [
      'The morning smells of dew and ash.',
      'Up early, just how I like it.',
      'The sun is creeping over the wall. Time to work.',
      'A fresh morning. Let\'s see what it brings.',
      'The first smoke is already rising from the chimneys.',
      'Good morning! Had breakfast yet?',
    ],
    midday: [
      'Noon, and the market is buzzing.',
      'The sun is high, and so is the workload.',
      'A bite of bread and on we go.',
      'At midday every spot by the well is taken.',
      'Half the day done.',
      'So much bustle today! Hallstein is alive.',
    ],
    evening: [
      'Day\'s end! The council fire is calling.',
      'The evening turns cool. Good thing the fire is lit.',
      'A warm stew now, and all is well.',
      'The lamps are coming on. Hallstein gets cosy.',
      'Evenings are for the best stories.',
      'The shadows grow long. Don\'t stay out too late.',
    ],
    night: [
      'At night Hallstein is so quiet you can hear the wind.',
      'The torches at the gate are burning. Good.',
      'Still about this late, wanderer?',
      'The stars are clear over the Wendelauen.',
      'Whoever is still awake has either a watch or worries.',
      'Quietly now, most are already asleep.',
    ],
  },

  chrono: {
    early_morning: [
      'The early bird gets the ember!',
      'The best hours come before noon.',
      'I was up before the rooster knew it.',
      'Start early and your evening is your own.',
    ],
    early_evening: [
      'I\'m tired. Bed soon.',
      'My day is nearly over.',
      'My eyes are already closing.',
      'One more cup of tea, then under the blanket.',
    ],
    night_morning: [
      'Too early… far too early.',
      'Speak softly, I\'m not quite awake yet.',
      'Mornings are not for me. Ask me again after sunset.',
      'Anyone got herb tea? Strong?',
    ],
    night_evening: [
      'Now I\'m finally waking up.',
      'The night is young!',
      'My work goes best in the evening.',
      'When the others go to bed, my day begins.',
    ],
  },

  weather: {
    rain_brave: [
      'A little rain never scared anyone in Hallstein.',
      'Rain washes the ash off the roofs. Fine by me.',
      'I\'ll get wet either way. On we go.',
      'The rain is good for the fields.',
    ],
    rain_timid: [
      'Quick, under a roof, this weather will be the death of us!',
      'My boots are soaked through again.',
      'I hope this stops soon.',
      'In rain like this you\'re better off by the fire.',
    ],
    storm_brave: [
      'Let it thunder. The walls will hold.',
      'A proper storm! Makes you feel alive.',
      'Keep the torches dry!',
      'Thunder and lightning, and still I hold my post.',
    ],
    storm_timid: [
      'Did you see that lightning? I\'m going inside.',
      'Storms like this frighten me.',
      'I hope the lightning doesn\'t strike the barn.',
      'I count the seconds between flash and thunder. Too few.',
    ],
    ash_brave: [
      'Ember dust in the air. Cloth over the mouth and carry on.',
      'The ash is back. We know this.',
      'Ember dust won\'t keep me from my work.',
      'Ash on the roofs. Tomorrow we sweep.',
    ],
    ash_timid: [
      'The ember dust stings my eyes.',
      'When the ash falls, the withered come closer.',
      'I get scared when the sky turns this grey.',
      'Close the shutters, the dust gets in everywhere.',
    ],
    clear: [
      'What a clear sky!',
      'A day like this almost makes you forget the ash.',
      'The sun is kind to us today.',
      'In this weather you can see all the way to the hills.',
      'No dust in the air for once.',
    ],
    forge_rain: [
      'Blasted rain. Let damp reach the iron and the best steel rusts!',
      'In this weather the forge has to burn twice as hot.',
      'Cover the ore or it\'ll rust away on us!',
    ],
    farm_rain: [
      'Rain! The grain will thank me.',
      'The fields are drinking their fill.',
      'With this rain I won\'t need to water today.',
    ],
  },

  trait: {
    diligent: [
      'Work first, then the fire.',
      'If I finish this today, I\'ll sleep well.',
      'Order is half the craft.',
      'No time for breaks, there\'s too much to do.',
      'Good work takes patience.',
    ],
    lazy: [
      'Oh, surely that can wait until tomorrow.',
      'Just one more little break…',
      'Work too much and you forget to live.',
      'Has anyone seen where I put my work?',
    ],
    social: [
      'You won\'t believe what I\'ve heard today!',
      'Without company the day is only half as nice.',
      'I need to join the others at the fire soon.',
      'People should talk to each other more.',
      'The best news is heard at the well.',
    ],
    shy: [
      'Hm. I\'d rather keep to myself.',
      'Too many people on the square today.',
      'Quiet is worth something too.',
      'I don\'t talk much. But I listen well.',
    ],
    curious: [
      'I wonder what that is, over by the gate?',
      'I wonder what lies beyond the hills.',
      'Found anything new out there? Tell me!',
      'Every stone here has a story. I want to know them all.',
      'How does a rune station actually work?',
    ],
    brave: [
      'Let the withered come.',
      'Fear is for people without a shield.',
      'I\'ve seen worse than a few emberbrood.',
      'When it counts, I stand at the front.',
    ],
    timid: [
      'Did you hear that? Oh, just the wind.',
      'I don\'t like going outside the walls alone.',
      'I hope it stays quiet today.',
      'Every sound makes me jump.',
    ],
  },

  wounded: {
    healer: [
      'By the roots, you\'re bleeding! Come to me at once!',
      'You\'re not going back through that gate like this. Sit, I\'ll dress it.',
      'Who did this to you? Come here, quickly.',
      'Your wounds look bad. I have salve ready.',
      'Heal first, fight later. No arguments.',
    ],
    friend: [
      'You look terrible! Go to Maren, right now!',
      'By the stars, {player}, you\'re all battered!',
      'Sit down first. Hallstein needs you whole.',
      'That looks bad. Should I fetch Maren?',
      'Take care of yourself, friend. We still need you.',
    ],
    any: [
      'You look badly hurt.',
      'The healer is over there, by the herb beds.',
      'Did something get you out there?',
      'You should rest a while.',
    ],
  },

  mount: {
    expert: [
      'What a fine animal! {mount} has a splendid bearing.',
      'Look at those flanks. {mount} is well fed.',
      'Let me check {mount}\'s hooves when you have a moment.',
      '{mount} carries you well. Anyone can see you trust each other.',
      'A magnificent beast. Where did you find {mount}?',
    ],
    child: [
      'Can I pet {mount} later? Please!',
      'Whoa, {mount} is huge!',
      'When I grow up I want an animal like that too!',
      'Can {mount} run faster than the wind?',
    ],
    curious: [
      'That\'s a fine mount you have.',
      'Where does {mount} come from?',
      'You don\'t see an animal like that in Hallstein every day.',
      'Does {mount} bite? Just asking.',
    ],
  },

  mem: {
    received_gift: [
      'Your gift the other day sweetened my whole day. Thanks again!',
      'I still think of your present. That was kind of you.',
      'You really made me happy the other day.',
      'I won\'t forget that you thought of me.',
    ],
    crisis_defended: [
      'Nobody in Hallstein will forget that you stopped “{title}”!',
      'Since the business with “{title}” I sleep easier.',
      'Without you, “{title}” would have ended badly.',
      'Everyone still talks about how you stepped in at “{title}”.',
    ],
    incident_failed: [
      '“{title}” hit us hard. Next time we must be better prepared.',
      'After “{title}” we have a lot to rebuild.',
      'That business with “{title}” still sits heavy with me.',
    ],
    quest_heroics: [
      'I heard you finished “{quest}”. Wonderful!',
      '“{quest}” is done? All of Hallstein is talking about it.',
      'Thanks to you, “{quest}” is finally settled.',
      'You and “{quest}” – that will go in the chronicle.',
    ],
    building_upgraded: [
      'Have you seen? {building} is level {level} now!',
      '{building} keeps getting grander. Level {level}!',
      'Since {building} was expanded, everything runs better.',
      'The new level of {building} is something to see.',
    ],
    player_wounded: [
      'The other day you came back all battered. Take better care of yourself.',
      'I was worried when you came home hurt.',
      'Are your wounds any better?',
    ],
    admired_mount: [
      'I still keep thinking of {mount}. What an animal!',
      'Will you bring {mount} round again?',
      'Since I saw {mount}, I dream of riding.',
    ],
    friendly_chat: [
      'Our talk the other day did me good.',
      'I thought for a long time about what you told me.',
      'Nice that we could talk in peace the other day.',
    ],
    talked_player: [
      'You come by often. I like that.',
      'Another word already? Gladly.',
      'I enjoy talking with you.',
    ],
    weather_event: [
      'That storm the other day did quite some damage.',
      'After the last storm we had to patch three roofs.',
      'I hope weather like that doesn\'t come back soon.',
    ],
    masterpiece: [
      'Have you seen the masterpiece at {building}? Incredible!',
      'A true masterpiece, here in Hallstein. Who would have thought.',
      'Since the masterpiece at {building}, everyone is proud as a rooster.',
    ],
    boss_defeated: [
      'They say you defeated {boss}! Is it true?',
      '{boss} has fallen? Then it will be a little safer out there.',
      'Word of {boss} has reached all the way to the well.',
    ],
    player_levelup: [
      'You seem stronger than a few days ago.',
      'Anyone can see you\'ve learned a thing or two.',
      'Every fight makes you tougher, eh?',
    ],
  },

  // How a memory reads in the villager's memory (first person). Used by admin, dialogue window and gossip.
  memtext: {
    talked_player: 'Took the time to talk with me.',
    friendly_chat: 'Had a warm chat about life in Hallstein.',
    quest_heroics: 'Completed “{quest}” for our community.',
    building_upgraded: '{building} was upgraded to level {level}.',
    crisis_defended: 'Hallstein was defended against “{title}”.',
    incident_failed: '“{title}” hit {building} hard.',
    weather_event: 'A {weather} swept over Hallstein.',
    player_wounded: 'Saw you come back badly hurt and worried.',
    admired_mount: 'Admired your mount “{mount}”.',
    received_gift: 'Received “{gift}” from you.',
    received_gift_loved: 'Received “{gift}” from you – exactly what I love.',
    masterpiece: 'A masterpiece was completed at {building}.',
    boss_defeated: '{boss} was defeated.',
    player_levelup: 'You have grown stronger (level {level}).',
    hearsay: '{source} told me: {text}',
    weather_names: { rain: 'downpour', storm: 'heavy storm', ash: 'ashfall' },
  },

  gossip: {
    intro: [
      'Have you heard? {text}',
      'Between us: {text}',
      'Word is, {text}',
      'Know the latest? {text}',
      'Fresh from the well: {text}',
      'Don\'t tell anyone, but: {text}',
    ],
    from: [
      '{source} told me: {text}',
      'I have it from {source}: {text}',
      '{source} said earlier: {text}',
      'If {source} is to be believed: {text}',
    ],
  },

  tie: {
    friend: [
      '{other} and I stick together, whatever comes.',
      'Have you seen {other} today?',
      'You can always count on {other}.',
      'I need to stop by {other}\'s later.',
      'Without {other} the day would be half the fun.',
      '{other} already helped me this morning.',
    ],
    near_friend: [
      'Hey, {other}! Good to see you!',
      'Well, {other}, all in order?',
      '{other}, fire later?',
      'Look, {other} is here too!',
    ],
    rival: [
      '{other} thinks they know everything better again.',
      'Don\'t even talk to me about {other}.',
      'If {other} keeps this up, there\'ll be trouble.',
      'I heard what {other} says about me. Hah!',
      '{other} should sweep their own doorstep first.',
    ],
    near_rival: [
      'Oh, {other}. Of course.',
      'Don\'t give me that look, {other}.',
      'Hmph. {other} is here too.',
    ],
    family: [
      'Have you seen {other}? I always worry.',
      '{other} means the world to me.',
      'When {other} comes home, I\'ll cook something good.',
    ],
  },

  needs: {
    warmth: [
      'Ah, the warmth of the fire does me good.',
      'My fingers are numb.',
      'The wind is howling out there, but it\'s cosy here.',
      'A few minutes by the fire, then I\'m fine again.',
      'Brr, the wind comes straight from the hills today.',
    ],
    warmth_storm: [
      'Just get out of this weather!',
      'I\'m safe here by the fire.',
      'I\'m not moving until the storm has passed.',
    ],
    social: [
      'A warm stew at the council fire gives new strength!',
      'Good that we stick together in Hallstein.',
      'Who\'s telling the first story tonight?',
      'Move up a bit, there\'s room for one more.',
      'Ah, it does me good to chat again.',
    ],
    rest: [
      'Just rest my legs for a moment…',
      'I\'ll be back at it with fresh strength soon.',
      'My bones are heavy as granite today.',
      'Close my eyes for a moment…',
      'I\'ve earned a little rest.',
    ],
    sleep: [
      'Good night, Hallstein.',
      'Off to bed. Tomorrow will be a long day.',
      'I\'m dog-tired.',
      'Sleep well, all of you.',
    ],
    hungry: [
      'My stomach is growling.',
      'Is there any bread left?',
      'I could eat a whole pot of stew.',
    ],
  },

  gather: [
    'Long live Hallstein!',
    'To the light and the wild reawakened!',
    'Everyone to the fire! Tonight we celebrate!',
    'To our wanderer!',
    'So many faces by the fire. It does the heart good.',
    'Raise your cups, friends!',
  ],

  masterpiece: [
    'This masterpiece demands complete devotion…',
    'Every step has to be perfect!',
    'The masterpiece for Hallstein is nearly done!',
    'Don\'t disturb me, I\'m nearly there.',
    'This will be the best thing I\'ve ever made.',
    'One more finishing touch… and another…',
  ],

  // When a work step begins, by the villager's task chain (chainId)
  work: {
    forge_cycle: [
      'The forge has to be white-hot or nothing comes of it.',
      'Hear that ring? That\'s what good steel sounds like.',
      'Three more strikes, then into the water.',
      'Sparks fly, work thrives.',
      'More coal! The embers are fading.',
    ],
    lumber_cycle: [
      'Oak splits hard, but it lasts forever.',
      'Heave ho! Another log.',
      'Grown straight, sawn straight.',
      'I smell the resin in my sleep.',
      'Chop your own wood and it warms you twice.',
    ],
    mason_cycle: [
      'Stone doesn\'t lie. One bad strike and it breaks.',
      'Straight edge, clean joint.',
      'Granite from the Hallgrub. There\'s none better.',
      'The plumb line tells the truth.',
      'Dust in my eyes, pride in my heart.',
    ],
    healer_cycle: [
      'Silvermoss for wounds, chamomile for nerves.',
      'Grind it fine or it won\'t work.',
      'The vials are filled. Let\'s hope no one needs them.',
      'One drop too many and it turns bitter.',
      'The herbs smell especially strong today.',
    ],
    druid_cycle: [
      'Grow, little ones, grow.',
      'The roots whisper if you listen closely.',
      'Under the glass roof, nature breathes.',
      'Clear water, good soil, lots of patience.',
      'This bud will open soon.',
    ],
    market_cycle: [
      'Potions! Scrolls! Honest luck!',
      'Two crates still missing from the list…',
      'Finest goods from the Wendelauen!',
      'Fancy a little game, wanderer?',
      'Every coin counts in times like these.',
    ],
    tavern_cycle: [
      'The barrel\'s freshly tapped!',
      'If you\'re thirsty, come to us.',
      'The stew needs another pinch of salt.',
      'Rinse the mugs, wipe the tables, smile.',
      'It\'ll be packed tonight, I can feel it.',
    ],
    stables_cycle: [
      'Easy, my good one. Easy.',
      'Fresh hay and clear water for all.',
      'This coat shines like polished copper.',
      'Pick the hooves, then there\'s oats.',
      'An animal can tell if you mean well.',
    ],
    guard_cycle: [
      'The road is quiet. For now.',
      'Eyes open, shields up.',
      'No shadow gets past this gate.',
      'Relief comes soon. No yawning until then.',
      'Who goes there? Oh, it\'s you.',
    ],
    bastion_cycle: [
      'The battlements are manned, the torches lit.',
      'From up here you see everyone who comes.',
      'For Hallstein and the Wendelauen!',
      'The captain can rely on us.',
      'Wind from the north. Smells of ash.',
    ],
    farm_cycle: [
      'The ears are full.',
      'Fed animals, quiet farm.',
      'A good plough is half the harvest.',
      'If the weather holds, it\'ll be a good year.',
      'Water for grain and cattle!',
    ],
    plantation_cycle: [
      'These berries are nearly ripe.',
      'One clean cut doubles the next harvest.',
      'The vines climb faster than I can watch.',
      'Sweet and juicy, just as it should be.',
      'Whoever plants believes in tomorrow.',
    ],
    curious_child: [
      'Whoa, look how high the sparks fly!',
      'Is there honey cake again today?',
      'Can you hear the stone humming?',
      'I want to have an adventure too!',
      'Bet I can run faster than you?',
    ],
    elder_walk: [
      'Hallstein writes a new chapter every week.',
      'Old signs… and yet they wake again.',
      'As long as this fire burns, Hallstein stands firm.',
      'In my youth everything here was different.',
      'You must know the past to understand tomorrow.',
    ],
    scout_cycle: [
      'Fresh tracks to the north.',
      'The wind is turning. That means trouble.',
      'Whoever goes out should know what awaits them.',
      'I saw tracks that weren\'t made by wolves.',
      'The runes shimmer calmly today. A good sign.',
    ],
    chronicler_cycle: [
      'Every deed deserves a place in the chronicle.',
      'How do you actually spell “emberbrood”?',
      'Tell me what you\'ve seen out there!',
      'The ink runs short. And the stories grow.',
      'One day someone will read what we lived through today.',
    ],
  },

  // Two-villager conversations (A, B, A)
  chat: {
    rival: [
      ['Talking faster than working again?', 'Mind your own tools. Mine at least hold!', 'Hmph. We\'ll see whose work survives the winter.'],
      ['You\'re standing in my light.', 'Then go somewhere else.', 'I was here first and you know it.'],
      ['Nice work there. For a beginner.', 'At least I work instead of just talking.', 'We\'ll see about that.'],
      ['Did you take my tools again?', 'As if I\'d touch your junk!', 'Someone did. And you were nearby.'],
      ['I hear you were boasting again yesterday.', 'You hear a lot when you eavesdrop all day.', 'Hah. I have better things to do.'],
    ],
    close: [
      ['How was your shift today? You look pleased.', 'Better than last week! Hallstein is slowly blooming.', 'We\'ll drink a hot cup to that later.'],
      ['Have you noticed how safe the lanes have become?', 'Yes. Since the wanderer keeps the roads clear, everyone breathes easier.', 'Good that we get to see it together.'],
      ['I saved you a piece of bread.', 'You\'re a treasure. I haven\'t eaten a thing.', 'I thought so. Eat before it gets cold.'],
      ['Remember last winter?', 'How could I forget. We hardly had any wood.', 'And yet we\'re still here. Together.'],
      ['You look tired. Everything all right?', 'Just a long night. Nothing tea won\'t cure.', 'Then I\'ll put the water on.'],
      ['Coming to the fire tonight?', 'If you tell the bear story, sure.', 'Deal. But with more bear this time.'],
    ],
    neutral: [
      ['Good day! All quiet over at yours?', 'Quiet enough to work, and enough to do for two.', 'Let me know if you need a hand.'],
      ['The wind is coming in from the Wendelauen again.', 'As long as it brings no ember dust, fine by me.', 'True enough. Stay alert!'],
      ['Do you know if the trader has new goods today?', 'Tamsin mentioned crates from the valley.', 'Then I\'ll stop by later.'],
      ['Quite a crowd on the square today.', 'No wonder, with this weather.', 'As long as it stays peaceful.'],
      ['Have you seen the captain today?', 'He\'s at the north gate, as always.', 'Then I know where to find him.'],
      ['How is your family?', 'Well, thanks. Everyone healthy.', 'That\'s worth a lot these days.'],
      ['Smell that? Elise is cooking again.', 'My stomach noticed before you did.', 'See you at the tavern then.'],
      ['The west wall looks better than last week.', 'Voran and Boran didn\'t argue for once.', 'A miracle! That goes in the diary.'],
    ],
    evening: [
      ['It was a long day.', 'Every day is long if you use it well.', 'True. Come, to the fire.'],
      ['Look, the first stars.', 'They sparkle brightest over the Wendelauen.', 'Then it\'s time for a story.'],
      ['Another cup?', 'One more. Just one.', 'You say that every evening.'],
      ['Hear how quiet it gets?', 'The loveliest sound in Hallstein.', 'Yes. Peace.'],
    ],
    weather: [
      ['What weather!', 'I\'m soaked to the bone.', 'Come, the fire dries everything.'],
      ['Think the storm will last?', 'Till morning, surely.', 'Then I\'ll tie the shutters down.'],
      ['Ash lies on every roof again.', 'Sweeping tomorrow. Again.', 'Some day it will stop. Surely.'],
    ],
    gossip: [
      ['Have you heard? {text}', 'Really? That gives the whole village new heart!', 'Exactly. Spread the word.'],
      ['The latest from the well: {text}', 'Well I never! I have to tell the others.', 'But you didn\'t hear it from me!'],
      ['Between us: {text}', 'I had a feeling about that.', 'We\'ll see what comes of it.'],
      ['Imagine this: {text}', 'No! Who would have thought?', 'Me. I thought it.'],
    ],
    player: [
      ['Have you seen {player} today?', 'At the gate earlier. Just back from the Wendelauen.', 'Good. I always worry when someone is out there.'],
      ['I think {player} truly cares about Hallstein.', 'I think so too. You can tell by the deeds.', 'Then we should help where we can.'],
      ['What do you make of {player}?', 'A little quiet, but reliable.', 'You can\'t ask for more than that.'],
    ],
  },

  // Replies to "Chat" in the dialogue window
  talk: {
    gossip: [
      'By the way, have you heard? {text}',
      'I have to tell you something: {text}',
      'Know what I heard? {text}',
    ],
    memory: [
      'I often think of it: {text}',
      'Remember? {text}',
      'I can\'t get it out of my head: {text}',
    ],
    tie: [
      'Seen {other} lately? We\'re {label}, you know.',
      'I share a lot with {other}. {label}, that\'s what they call us.',
      'Ask {other} about me. We\'re {label}.',
    ],
    rival: [
      '{other}? Better not ask me. We\'re not exactly friends.',
      'If you see {other}: I have no time for quarrels.',
    ],
    habit: [
      '{habit} That\'s just how I am.',
      'You want to know what my day looks like? {habit}',
      'Oh, I\'m a creature of habit. {habit}',
    ],
    closing: [
      'Nice of you to take the time for a word.',
      'It\'s good when someone cares about our daily life.',
      'Come by again soon.',
      'Thanks for listening.',
      'You\'re easy to talk to.',
    ],
  },

  // General muttering when nothing more specific fits
  ambient: [
    'Did you hear the bell last night?',
    'Wood for the fire. Always wood for the fire.',
    'Mind the ember dust on the steps.',
    'They say the dead are thinner on the north road now.',
    'Hallstein stands. That alone is a lot.',
    'Tomorrow will be better. It has to be.',
    'Now where did I leave my pouch…',
    'One more day like this and I need new boots.',
  ],

  // Lines per villager: idle (to themselves), player (to the hero)
  npc: {
    aldric: {
      idle: ['Steel must glow before it sings.', 'Darin! The bellows are asleep again!', 'Bring me steel, not stories.', 'Iron from the old mines is the best.', 'A blade is only as good as its tempering.', 'My hammer and I understand each other without words.'],
      player: ['Whatever you don\'t need, I\'ll break down for scrap.', 'Show me your blade. Hm. It needs some love.', 'If you find good ore, bring it to me.', 'Your armour has seen better days.'],
    },
    darin: {
      idle: ['Fan the air evenly… evenly…', 'Master Hedda says I\'ll get the knack soon.', 'My arms burn, but that\'s part of it.', 'One day I\'ll forge my own sword.', 'I only dropped the hammer once today!'],
      player: ['Need anything from the forge? Hedda will be right there.', 'What does a blade feel like in a real fight?', 'I heard you fight emberbrood. Incredible.'],
    },
    mirela: {
      idle: ['Potions! Scrolls! Luck, sealed and honest!', 'Fancy a gamble?', 'The dice are warm today. A good sign.', 'Nothing ventured, nothing gained.', 'Hm, the sums don\'t add up. Count again.', 'Luck is a ware like any other.'],
      player: ['I have a special price for you today. Almost.', 'Feeling lucky, wanderer?', 'Care for a roll of fate?', 'Gold shines brightest when it changes hands.'],
    },
    oda: {
      idle: ['Sage, emberroot and clear spring water…', 'Aleit would have mixed this better than me.', 'May the light close every wound.', 'The herbs are especially potent today.', 'Who will come home hurt today, I wonder?'],
      player: ['Let me look at your wounds.', 'You have your mother\'s eyes, did you know?', 'Drink enough water out there.', 'Need healing potions? I have fresh ones.'],
    },
    senna: {
      idle: ['The seedlings like being talked to.', 'Can you hear the grove breathing?', 'Every healed spring makes the Wendelauen greener.', 'Wild herbs grow where nobody looks.', 'I smell rain.'],
      player: ['If you see rare herbs out there, remember the spot.', 'Nature is coming back. Thanks to you.', 'Mind the young shoots when you walk through the grove.'],
    },
    bram: {
      idle: ['Gate secured. No emberbrood in sight.', 'Every night I count the heads inside the walls.', 'A captain sleeps when the watch stands. Not before.', 'Torin! The western flank!', 'The road into the Wendelauen stays guarded.'],
      player: ['Wanderer. Good that you\'re here.', 'Report to me what you see out there.', 'Hallstein is safer since you keep the roads clear.', 'I don\'t ask where you learned to fight. I\'m just glad you did.'],
    },
    torin: {
      idle: ['Shield up, eyes open!', 'Bastion manned, captain!', 'The palisades stand firm.', 'Quiet shift today.', 'I haven\'t slept properly in three nights.'],
      player: ['Halt! Oh, it\'s you. Pass.', 'It\'s dangerous out there, don\'t forget.', 'If you need help, tell the captain.'],
    },
    balin: {
      idle: ['The mead is especially sweet today!', 'A mug for you, a mug for me…', 'Elise, the barrels! The guests are thirsty!', 'Whoever drinks with me tells me everything. Sooner or later.', 'The best malt comes from Gerwin\'s fields.'],
      player: ['There\'s always a mug ready for you!', 'Come in, wanderer, and tell me what\'s going on outside.', 'I know every secret in Hallstein. Nearly every one.', 'A guest who pays is a good guest. A guest who talks is a better one.'],
    },
    elise: {
      idle: ['The stew smells wonderful already!', 'Nobody sits alone with us.', 'One more loaf into the oven…', 'Veda told me a new recipe.', 'I\'ve wiped the tables three times.'],
      player: ['Have you had anything warm today?', 'Sit down, I\'ll bring you a bowl.', 'You look hungry, wanderer.'],
    },
    kael: {
      idle: ['Oak. Dry and tough.', 'Straight cut, strong roof.', 'I wash the sawdust off at the well in the evening.', 'Jorin will help me carry later.', 'The saw needs fresh oil.'],
      player: ['Need timber? I have plenty.', 'Good beams last longer than any promise.', 'If you see good wood, let me know.'],
    },
    boran: {
      idle: ['Granite and basalt, no monster breaks that!', 'Voran and his plans. Hah!', 'One good strike splits any block.', 'Stone dust dries out your throat.', 'I knock on the stone. It tells me where it breaks.'],
      player: ['You have strong arms. Want to have a swing?', 'Nothing against plans, but stone wants to be felt.', 'Don\'t listen to Voran. Listen to the stone.'],
    },
    voran: {
      idle: ['Not a hair\'s breadth of play, or the arch won\'t hold.', 'Boran has cut crooked again.', 'I\'ve drawn new plans.', 'With true keystones a vault lasts centuries.', 'We need more building stone.'],
      player: ['A building is only as good as its plan.', 'If you expand Hallstein, ask me first.', 'See this arch? Mathematics in stone.'],
    },
    garrick: {
      idle: ['Easy, my grey… good animal.', 'The stables are ready for a ride.', 'Straps and saddles sit right.', 'I know every horse by its hoofbeat.', 'Pim has been to the foals three times today.'],
      player: ['How is your mount doing?', 'A good animal is worth more than a good sword.', 'Bring your animal to me, I\'ll have a look.'],
    },
    gerwin: {
      idle: ['The soil bears fruit again!', 'Wind from the west. Good for the grain.', 'Fresh grain for all of Hallstein!', 'Martha, did you count the sacks?', 'If the weather holds, it\'ll be a good harvest.'],
      player: ['You eat bread too, don\'t you? Then you know whom to thank.', 'Keep the Wendelauen safe and we\'ll harvest enough for all.', 'A farmer sees the weather before it comes.'],
    },
    martha: {
      idle: ['Good animal!', 'Fresh hay coming right up!', 'The animals feel safe behind our walls.', 'I baked bread, who wants some?', 'Hm hm hmm… the old herding song.'],
      player: ['Would you like some bread? Fresh from the oven.', 'The cows like you. That\'s a good sign.', 'Take care of yourself, child.'],
    },
    veda: {
      idle: ['Sweet grapes and ripe berries!', 'These vines bear double this year.', 'Elise gets the first berries for her cake.', 'A bed without weeds is like a song without a rest.', 'Try one. No, not that one, it\'s still sour.'],
      player: ['Do you like berries? Help yourself.', 'If you find seeds, bring them to me!', 'The plantation thrives because you heal the groves.'],
    },
    lys: {
      idle: ['I want to go riding one day too!', 'Hagen says I can join the patrol soon!', 'Come here, little dog!', 'Bet I can jump higher than a horse?', 'Did you see the ember sparks? They dance!'],
      player: ['Are you really a hero? A real one?', 'Tell me about the monsters! Please!', 'Can I come along? Just a little way?', 'I found a beetle today. Want to see?'],
    },
    hesk: {
      idle: ['The old scriptures spoke of this time.', 'As long as the fire burns, Hallstein stands.', 'Now where are my spectacles…', 'The runes are waking. I always knew it.', 'Elena writes faster than I can think.'],
      player: ['Young friend, sit, I\'ll tell you of the old days.', 'The builders left more behind than stones.', 'Your mother was a wise woman. She still is.'],
    },
    tobin: {
      idle: ['Where has Ilka got to now?', 'Strong beams for new roofs!', 'Here, Hedda, fresh wood for your forge!', 'So the council fire never goes out.', 'My Ilka is the best scout far and wide.'],
      player: ['Thank you for bringing my Ilka home.', 'Need a hand? I\'ll pitch in.', 'If you see Ilka out there, send her home.'],
      missing: ['Ilka? Ilka!', 'Has anyone seen my girl?', 'She was right here a moment ago.', 'Please, if you see Ilka, tell me!'],
    },
    wren: {
      idle: ['Fresh tracks to the north.', 'Father is worrying again. As always.', 'The wind smells of ash.', 'I know every path up to the barrows.', 'Captain Hagen needs to see these tracks.'],
      player: ['Thanks again for finding me.', 'There are tracks out there that might interest you.', 'If you head north, take the path by the brook.'],
    },
    lyra: {
      idle: ['Moonlight makes the essence clearer.', 'These spores cross traits in astonishing ways.', 'Crystal clear. Perfect for my brews.', 'Three drops, not four. Never four.', 'Senna understands my plants almost as well as I do.'],
      player: ['Bring me rare blossoms and I\'ll show you what\'s inside them.', 'Curious? Good. Curiosity is the start of all alchemy.', 'Don\'t touch. That is… unstable.'],
    },
    theron: {
      idle: ['Trust is the strongest chain.', 'These greys have fire in their blood.', 'Wild packs are moving north.', 'Good feed, loyal companions.', 'I\'ve tamed beasts that others flee from.'],
      player: ['Show me your animal. I\'ll see at once what it lacks.', 'A beast follows you not out of fear but respect.', 'If you want to tame a wild animal, ask me.'],
    },
    kaelen: {
      idle: ['The fire never dies while a spark is kept.', 'I feel the pulse of the weave.', 'The Order would never have understood me.', 'The rune station hums restlessly today.', 'May the light show the way home.'],
      player: ['You carry something old within you. I can feel it.', 'The Order of Silence guards more than it admits.', 'When the weave calls, you should answer.'],
    },
    aleit: {
      idle: ['I often think of the days before the rift.', 'Maren brought me tea again.', 'My father taught me these herbs.', 'Sometimes I still hear him when the wind turns.', 'The fire reminds me of home.'],
      player: ['My child. Take care out there.', 'Have you eaten enough? You look pale.', 'I am so proud of you.', 'Your father would be proud of you.'],
    },
    elena: {
      idle: ['Every name deserves a place in the chronicle.', 'Gerlach knows more than he tells.', 'The ink is almost gone.', 'I must write that down before I forget.'],
      player: ['Tell me what you\'ve been through. For the chronicle.', 'Your deeds already fill three pages.', 'Every good story needs a hero.'],
    },
    varek: {
      idle: ['The province map is no longer right.', 'An expedition needs supplies for two weeks.', 'Hagen holds the gate, I keep my eyes ahead.', 'West of the brook there\'s a better way.'],
      player: ['You know the Wendelauen better than my maps.', 'If you plan an expedition, come to me.', 'Report to me if you find new routes.'],
    },
  },
};
