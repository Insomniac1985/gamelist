export const GOTY_CATEGORIES = [
  ["fun", "MOST FUN", "Game of the Year"],
  ["singleplayer", "FAVORITE SINGLEPLAYER", "Best Narrative"],
  ["multiplayer", "FAVORITE MULTIPLAYER", "Best Multiplayer"],
  ["indie", "FAVORITE INDIE", "Best Independent Game"],
  ["soundtrack", "FAVORITE SOUNDTRACK", "Best Score and Music"],
  ["surprise", "BIGGEST SURPRISE", "Best Debut Indie Game"],
  ["disappointment", "BIGGEST DISAPPOINTMENT", ""],
];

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
    surprise: ["Dressmaker", "Esoteric Ebb", "Orbitals", "REPLACED", "Silver Pines"],
    disappointment: [],
  },
};
