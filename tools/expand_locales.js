const fs = require('fs');

// 1. Update de.js
const dePath = 'f:/Emberwild/src/data/locales/de.js';
let de = fs.readFileSync(dePath, 'utf8');

const deAdditions = `
  menu: {
    continue: 'Fortsetzen',
    choose_hero: 'Held wählen',
    new_game: 'Neues Spiel',
    settings: 'Einstellungen',
    credits: 'Mitwirkende',
    saved_heroes: '{n} gespeicherte Helden',
    play: 'Spielen',
    delete: 'Löschen',
    delete_confirm: 'Sicher?',
    shared_stash_note: 'Alle Helden teilen sich die Beutetruhe in Emberwatch.',
    choose_hero_title: 'Wähle deinen Helden',
  },
  create: {
    header: 'Wähle deinen Pfad',
    name_placeholder: 'Dein Heldenname',
    name_label: 'Name',
    avatar_label: 'Profilbild / Avatar',
    back: 'Zurück',
    begin: 'Abenteuer beginnen',
    hint_drag: 'Ziehen, um den Helden zu drehen',
  },
  pause: {
    title: 'Pausiert',
    resume: 'Weiterspielen',
    settings: 'Einstellungen',
    quit_title: 'Speichern & zum Hauptmenü',
  },
  quests_ui: {
    title: 'Quest-Tagebuch',
    main_quests: 'Die Haupt-Saga',
    side_quests: 'Neben-Quests',
    track: 'Verfolgen',
    tracked: 'Aktiv verfolgt',
    difficulty: 'Schwierigkeitsgrad',
    giver: 'Auftraggeber',
    objectives: 'Ziele',
    rewards: 'Belohnungen',
    state_locked: 'Noch unbekannt',
    state_available: 'Verfügbar',
    state_active: 'In Bearbeitung',
    state_done: 'Abgeschlossen',
  },
`;

de = de.replace('common: {', deAdditions + '\n  common: {');
fs.writeFileSync(dePath, de, 'utf8');
console.log('de.js updated with UI dictionaries.');

// 2. Update en.js
const enPath = 'f:/Emberwild/src/data/locales/en.js';
let en = fs.readFileSync(enPath, 'utf8');

const enAdditions = `
  menu: {
    continue: 'Continue',
    choose_hero: 'Choose Hero',
    new_game: 'New Game',
    settings: 'Settings',
    credits: 'Credits',
    saved_heroes: '{n} saved heroes',
    play: 'Play',
    delete: 'Delete',
    delete_confirm: 'Sure?',
    shared_stash_note: 'All heroes share the stash in Emberwatch.',
    choose_hero_title: 'Choose Your Hero',
  },
  create: {
    header: 'Choose Your Path',
    name_placeholder: 'Your Hero Name',
    name_label: 'Name',
    avatar_label: 'Portrait / Avatar',
    back: 'Back',
    begin: 'Begin Adventure',
    hint_drag: 'Drag to turn the hero',
  },
  pause: {
    title: 'Paused',
    resume: 'Resume',
    settings: 'Settings',
    quit_title: 'Save & Quit to Title',
  },
  quests_ui: {
    title: 'Quest Log',
    main_quests: 'The Main Saga',
    side_quests: 'Side Quests',
    track: 'Track',
    tracked: 'Tracked',
    difficulty: 'Difficulty',
    giver: 'Giver',
    objectives: 'Objectives',
    rewards: 'Rewards',
    state_locked: 'Not yet known',
    state_available: 'Available',
    state_active: 'In progress',
    state_done: 'Completed',
  },
`;

en = en.replace('common: {', enAdditions + '\n  common: {');
fs.writeFileSync(enPath, en, 'utf8');
console.log('en.js updated with UI dictionaries.');

