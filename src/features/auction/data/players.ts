/*
  Players taken from the VFA player database (vfa-efootball.pro.bd/players).
  `club` is the club each player was with in Season 08. Positions use the
  site's own codes. "Highlighted" marks big names likely to draw competing bids.
*/
export interface Player {
  name: string;
  pos: "GK" | "DF" | "MF" | "FW";
  club: string;
  highlighted?: boolean;
}

export const PLAYERS: Player[] = [
  { name: "Lamine Yamal", pos: "FW", club: "Mystic Spyder", highlighted: true },
  { name: "Kevin De Bruyne", pos: "MF", club: "Beast Era FC", highlighted: true },
  { name: "Virgil van Dijk", pos: "DF", club: "NR Elite", highlighted: true },
  { name: "Robert Lewandowski", pos: "FW", club: "Astral Warriors", highlighted: true },
  { name: "Zlatan Ibrahimović", pos: "FW", club: "Mystic Spyder", highlighted: true },
  { name: "Cole Palmer", pos: "MF", club: "Beast Era FC" },
  { name: "Rúben Dias", pos: "DF", club: "Scarlet Shield XI" },
  { name: "Gianluigi Buffon", pos: "GK", club: "NR Elite" },
  { name: "Declan Rice", pos: "MF", club: "NR Elite" },
  { name: "Rafael Leão", pos: "FW", club: "Mystic Spyder" },
  { name: "Luka Modrić", pos: "MF", club: "Mystic Spyder" },
  { name: "Joshua Kimmich", pos: "MF", club: "Astral Warriors" },
  { name: "Andy Robertson", pos: "DF", club: "Beast Era FC" },
  { name: "Victor Osimhen", pos: "FW", club: "NR Elite" },
  { name: "Iker Casillas", pos: "GK", club: "Scarlet Shield XI" },
  { name: "Phil Foden", pos: "MF", club: "Mystic Spyder" },
  { name: "Luis Díaz", pos: "FW", club: "Beast Era FC" },
  { name: "Casemiro", pos: "MF", club: "Astral Warriors" },
  { name: "Jordan Pickford", pos: "GK", club: "Beast Era FC" },
  { name: "Willian Pacho", pos: "DF", club: "Astral Warriors" },
  { name: "Ferran Torres", pos: "FW", club: "Mystic Spyder" },
  { name: "Fikayo Tomori", pos: "DF", club: "Scarlet Shield XI" },
];
