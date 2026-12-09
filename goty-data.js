export const GOTY_CATEGORIES = [
  ["fun", "MOST FUN", "Game of the Year"],
  ["singleplayer", "FAVORITE SINGLEPLAYER", "Best Narrative"],
  ["multiplayer", "FAVORITE MULTIPLAYER", "Best Multiplayer"],
  ["indie", "FAVORITE INDIE", "Best Independent Game"],
  ["soundtrack", "FAVORITE SOUNDTRACK", "Best Score and Music"],
  ["surprise", "BIGGEST SURPRISE", ""],
];

// Game-focused categories from https://thegameawards.com/categories.
// Person, team, company and non-game awards are excluded from the picker.
export const GOTY_AWARD_CATEGORIES = [
  ["award-narrative", "Best Narrative"], ["award-indie", "Best Independent Game"],
  ["award-music", "Best Score and Music"], ["award-multiplayer", "Best Multiplayer"],
  ["award-direction", "Best Game Direction"], ["award-art", "Best Art Direction"],
  ["award-audio", "Best Audio Design"],
  ["award-impact", "Games for Impact"], ["award-accessibility", "Innovation in Accessibility"],
  ["award-ongoing", "Best Ongoing"],
  ["award-debut", "Best Debut Indie Game"], ["award-mobile", "Best Mobile Game"],
  ["award-vr", "Best VR / AR"], ["award-action", "Best Action Game"],
  ["award-adventure", "Best Action / Adventure"], ["award-rpg", "Best Role Playing"],
  ["award-fighting", "Best Fighting"], ["award-family", "Best Family"],
  ["award-strategy", "Best Sim / Strategy"], ["award-racing", "Best Sports / Racing"],
  ["award-esports", "Best Esports Game"],
  ["award-anticipated", "Most Anticipated Game"],
].map(([key, title]) => [key, title, title]);
export const ALL_GOTY_CATEGORIES = [...GOTY_CATEGORIES, ["disappointment", "BIGGEST DISAPPOINTMENT", ""], ...GOTY_AWARD_CATEGORIES];

// The 25 game-focused categories in the official 2026 ballot order.
// https://thegameawards.com/categories (checked 9 December 2026).
export const OFFICIAL_GOTY_CATEGORIES = [
  ["fun", "Game of the Year"], ["award-direction", "Best Game Direction"],
  ["award-narrative", "Best Narrative"], ["award-art", "Best Art Direction"],
  ["award-music", "Best Score and Music"], ["award-audio", "Best Audio Design"],
  ["award-impact", "Games for Impact"], ["award-accessibility", "Innovation in Accessibility"],
  ["award-ongoing", "Best Ongoing"], ["award-community", "Best Community Support"],
  ["award-indie", "Best Independent Game"], ["award-debut", "Best Debut Indie Game"],
  ["award-mobile", "Best Mobile Game"], ["award-vr", "Best VR / AR"],
  ["award-action", "Best Action Game"], ["award-adventure", "Best Action / Adventure"],
  ["award-rpg", "Best Role Playing"], ["award-fighting", "Best Fighting"],
  ["award-family", "Best Family"], ["award-strategy", "Best Sim / Strategy"],
  ["award-racing", "Best Sports / Racing"], ["award-multiplayer", "Best Multiplayer"],
  ["award-creation", "Best User Creation"], ["award-esports", "Best Esports Game"],
  ["award-anticipated", "Most Anticipated Game"],
].map(([key, title]) => [key, title, title]);

// Award nominations are editorial data, not an IGDB field. Keep their year and
// source explicit; IGDB supplies the matching records and artwork at runtime.
export const AWARD_NOMINEES = {
  2026: {
    source: "https://www.gematsu.com/2026/11/the-game-awards-2026-nominees-announced",
    fun: ["007 First Light", "CONTROL Resonant", "Grand Theft Auto VI", "The Legend of Zelda: Ocarina of Time", "Phantom Blade Zero", "Resident Evil Requiem"],
    singleplayer: ["007 First Light", "The Blood of Dawnwalker", "CONTROL Resonant", "Grand Theft Auto VI", "Resident Evil Requiem"],
    multiplayer: ["Big Walk", "Call of Duty: Modern Warfare 4", "Gears of War: E-Day", "Marathon", "Meccha Chameleon", "Orbitals"],
    indie: ["Big Walk", "Cairn", "Denshattack!", "Mewgenics", "Mina the Hollower"],
    soundtrack: ["Ace Combat 8: Wings of Theve", "Grand Theft Auto VI", "Mixtape", "Phantom Blade Zero", "The Legend of Zelda: Ocarina of Time"],
    surprise: [],
    disappointment: [],
  },
};

// Complete game-focused nominee lists, checked against the official category pages:
// https://thegameawards.com/categories (2026, checked 9 December 2026).
// Duplicate award categories share the default lists to stay synchronized.
Object.assign(AWARD_NOMINEES[2026], {
  sources: {
    "award-community":"https://thegameawards.com/categories/best-community-support",
    "award-creation":"https://thegameawards.com/categories/best-user-creation",
  },
  "award-community": ["Crimson Desert", "Helldivers 2", "No Man’s Sky", "The Witcher 3: Wild Hunt", "Warframe"],
  "award-creation": ["A Dream of Silence: Revamped", "Create Aeronautics", "Nopixel V", "Star Wars Droid Tycoon", "TTK"],
  "award-narrative": AWARD_NOMINEES[2026].singleplayer,
  "award-indie": AWARD_NOMINEES[2026].indie,
  "award-music": AWARD_NOMINEES[2026].soundtrack,
  "award-multiplayer": AWARD_NOMINEES[2026].multiplayer,
  "award-direction": ["CONTROL Resonant", "Grand Theft Auto VI", "Phantom Blade Zero", "Pragmata", "Resident Evil Requiem"],
  "award-art": ["CONTROL Resonant", "Grand Theft Auto VI", "Mouse: P.I. for Hire", "Phantom Blade Zero", "The Legend of Zelda: Ocarina of Time"],
  "award-audio": ["Ace Combat 8: Wings of Theve", "CONTROL Resonant", "Grand Theft Auto VI", "Resident Evil Requiem", "Star Wars: Galactic Racer"],
  "award-impact": ["Big Walk", "Cairn", "Forever Ago", "Life is Strange: Reunion", "Lily’s World XD", "Mixtape"],
  "award-accessibility": ["Assassin’s Creed Black Flag Resynced", "Forza Horizon 6", "Gears of War: E-Day", "Marvel’s Wolverine", "Rhythm Heaven Groove"],
  "award-ongoing": ["ARC Raiders", "Final Fantasy XIV", "Fortnite", "No Man’s Sky", "The Witcher 3: Wild Hunt"],
  "award-debut": ["Dressmaker", "Esoteric Ebb", "Orbitals", "REPLACED", "Silver Pines"],
  "award-mobile": ["Arknights: Endfield", "Monster Hunter Outlanders", "Neverness to Everness", "Pokémon Champions", "Where Winds Meet"],
  "award-vr": ["Forefront", "Into the Radius 2", "Little Nightmares VR: Altered Echoes", "Teenage Mutant Ninja Turtles: Empire City", "Thief VR: Legacy of Shadow"],
  "award-action": ["Ace Combat 8: Wings of Theve", "Gears of War: E-Day", "Onimusha: Way of the Sword", "Phantom Blade Zero", "Saros"],
  "award-adventure": ["007 First Light", "CONTROL Resonant", "Grand Theft Auto VI", "Pragmata", "Resident Evil Requiem", "The Legend of Zelda: Ocarina of Time"],
  "award-rpg": ["Final Fantasy Resonance", "Fire Emblem: Fortune’s Weave", "Monster Hunter Stories 3: Twisted Reflection", "The Blood of Dawnwalker", "Trails in the Sky 2nd Chapter"],
  "award-fighting": ["2XKO", "Avatar Legends: The Fighting Game", "Invincible VS", "Marvel Tōkon: Fighting Souls", "My Hero Academia: All’s Justice"],
  "award-family": ["Big Walk", "LEGO Batman: Legacy of the Dark Knight", "Nintendo Switch Sports Resort", "Pokémon Pokopia", "Yoshi and the Mysterious Book"],
  "award-strategy": ["Mewgenics", "Planet Zoo 2", "Pokémon Pokopia", "Slay the Spire 2", "Star Wars Zero Company"],
  "award-racing": ["EA Sports FC 27", "Forza Horizon 6", "Nintendo Switch Sports Resort", "Screamer", "Star Wars: Galactic Racer"],
  "award-esports": ["Counter-Strike 2", "Dota 2", "League of Legends", "Mobile Legends: Bang Bang", "VALORANT"],
  "award-anticipated": ["Fable", "Final Fantasy VII Revelation", "God of War Laufey", "Resident Evil Veronica", "The Witcher IV"],
});

// These awards consider continuing games and releases from earlier years.
// When IGDB has same-named records, prefer the original release, not the GOTY year.
export const AWARD_CATEGORIES_ANY_RELEASE_YEAR = [
  "award-mobile", "award-ongoing", "award-fighting", "award-esports",
  "award-community", "award-creation",
];
