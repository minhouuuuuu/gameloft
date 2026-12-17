// Source unique des données de campagne.
// Tout ce qui est chiffré ou daté sur le site vient d'ici (data-bind dans le HTML).
export const CAMPAIGN = {
  priceUSD: 29.99,
  target: 750,
  startISO: "2027-01-17T00:00:00Z",
  endISO: "2027-02-14T23:59:59-08:00", // 4 semaines, fin le jour de la Saint-Valentin (heure du Pacifique)
  endTimeZone: "America/Los_Angeles",
  markets: ["United States", "European Union", "United Kingdom", "Brazil"],
  figurine: {
    heightCm: 12,
    weightG: 200,
    bonus: "A6 sticker sheet",
    // PROPOSITION de finitions, à faire valider par Gameloft
    finishes: [
      { id: "eyes", label: "Glossy heart eyes" },
      { id: "earring", label: "Gold-glitter earring" },
    ],
  },
  milestones: [
    // PROPOSITION, à afficher comme "subject to Gameloft approval"
    { at: 250, label: "Hearts Dragon wallpaper pack" },
    { at: 500, label: "Exclusive in-game décor for every backer" },
    { at: 750, label: "She hatches. Production begins!" },
  ],
  stores: { ios: "#", android: "#", windows: "#" },
  demo: { enabled: true, seedCount: 486, tickEverySec: [9, 22] }, // compteur simulé + badge "Demo data"
  storageKey: "hearts-dragon:preorders:v1",
};
