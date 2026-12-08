export const GOTY_CATEGORIES = [
  ["fun", "MOST FUN", "Game of the Year"],
  ["singleplayer", "FAVORITE SINGLEPLAYER", "Best Narrative"],
  ["multiplayer", "FAVORITE MULTIPLAYER", "Best Multiplayer"],
  ["indie", "FAVORITE INDIE", "Best Independent Game"],
  ["soundtrack", "FAVORITE SOUNDTRACK", "Best Score and Music"],
  ["surprise", "BIGGEST SURPRISE", ""],
  ["disappointment", "BIGGEST DISAPPOINTMENT", ""],
];

// Remaining categories from https://thegameawards.com/categories.
export const GOTY_AWARD_CATEGORIES = [
  ["award-narrative", "Best Narrative"], ["award-indie", "Best Independent Game"],
  ["award-music", "Best Score and Music"], ["award-multiplayer", "Best Multiplayer"],
  ["award-direction", "Best Game Direction"], ["award-art", "Best Art Direction"],
  ["award-audio", "Best Audio Design"], ["award-performance", "Best Performance"],
  ["award-impact", "Games for Impact"], ["award-accessibility", "Innovation in Accessibility"],
  ["award-ongoing", "Best Ongoing"], ["award-community", "Best Community Support"],
  ["award-debut", "Best Debut Indie Game"], ["award-mobile", "Best Mobile Game"],
  ["award-vr", "Best VR / AR"], ["award-action", "Best Action Game"],
  ["award-adventure", "Best Action / Adventure"], ["award-rpg", "Best Role Playing"],
  ["award-fighting", "Best Fighting"], ["award-family", "Best Family"],
  ["award-strategy", "Best Sim / Strategy"], ["award-racing", "Best Sports / Racing"],
  ["award-adaptation", "Best Adaptation"], ["award-creation", "Best User Creation"],
  ["award-creator", "Content Creator of the Year"], ["award-athlete", "Best Esports Athlete"],
  ["award-esports", "Best Esports Game"], ["award-team", "Best Esports Team"],
  ["award-anticipated", "Most Anticipated Game"],
].map(([key, title]) => [key, title, title]);
export const ALL_GOTY_CATEGORIES = [...GOTY_CATEGORIES, ...GOTY_AWARD_CATEGORIES];

// Award nominations are editorial data, not an IGDB field. Keep their year and
// source explicit; IGDB supplies the matching records and artwork at runtime.
export const AWARD_NOMINEES = {
  2026: {
    source: "https://www.gematsu.com/2026/11/the-game-awards-2026-nominees-announced",
    fun: ["007 First Light", "CONTROL Resonant", "Grand Theft Auto VI", "The Legend of Zelda: Ocarina of Time", "Phantom Blade Zero", "Resident Evil Requiem"],
    singleplayer: ["007 First Light", "The Blood of Dawnwalker", "CONTROL Resonant", "Grand Theft Auto VI", "Resident Evil Requiem"],
    multiplayer: ["Big Walk", "Call of Duty: Modern Warfare 4", "Gears of War: E-Day", "Marathon", "Meccha Chameleon", "Orbitals"],
    indie: ["Big Walk", "Cairn", "Denshattack!", "Mewgenics!", "Mina the Hollower"],
    soundtrack: ["Ace Combat 8: Wings of Theve", "Grand Theft Auto VI", "Mixtape", "Phantom Blade Zero"],
    surprise: [],
    disappointment: [],
  },
};

// Game records for the additional game-focused awards. Awards for people,
// teams, adaptations and user creations start with a personal game search.
Object.assign(AWARD_NOMINEES[2026], {
  "award-narrative": AWARD_NOMINEES[2026].singleplayer,
  "award-indie": AWARD_NOMINEES[2026].indie,
  "award-music": AWARD_NOMINEES[2026].soundtrack,
  "award-multiplayer": AWARD_NOMINEES[2026].multiplayer,
  "award-direction": ["CONTROL Resonant", "Grand Theft Auto VI"],
  "award-art": ["CONTROL Resonant", "Phantom Blade Zero"],
  "award-audio": ["Grand Theft Auto VI", "Resident Evil Requiem"],
  "award-performance": ["Resident Evil Requiem", "Marvel's Wolverine"],
  "award-impact": ["Big Walk", "Cairn"],
  "award-accessibility": ["Forza Horizon 6", "Gears of War: E-Day"],
  "award-ongoing": ["Fortnite", "Final Fantasy XIV"],
  "award-community": ["Helldivers II", "No Man's Sky"],
  "award-debut": ["Esoteric Ebb", "REPLACED"],
  "award-mobile": ["Arknights: Endfield", "Pokemon Champions"],
  "award-vr": ["Into the Radius 2", "Thief VR: Legacy of Shadow"],
  "award-action": ["Phantom Blade Zero", "Saros"],
  "award-adventure": ["CONTROL Resonant", "Resident Evil Requiem"],
  "award-rpg": ["The Blood of Dawnwalker", "Monster Hunter Stories 3: Twisted Reflection"],
  "award-fighting": ["2XKO", "Invincible VS"],
  "award-family": ["Pokemon Pokopia", "LEGO Batman: Legacy of the Dark Knight"],
  "award-strategy": ["Mewgenics!", "Slay the Spire 2"],
  "award-racing": ["Forza Horizon 6", "Screamer"],
  "award-esports": ["Counter-Strike 2", "VALORANT"],
  "award-anticipated": ["Fable", "The Witcher IV"],
});
