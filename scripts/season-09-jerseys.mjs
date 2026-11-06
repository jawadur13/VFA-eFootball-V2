/**
 * Shirt numbers for the twelve Season 9 squads, taken from real life.
 *
 * The auction sheet has no numbers in it — the "No." column on the old site is
 * just the row's position on screen. So these come from the shirt each player
 * actually wears, or wore: Maradona 10, Cafu 2, Trent 66, Musiala 42.
 *
 * The catch is that a drafted squad is not a real squad. Twelve managers
 * picked from the whole history of football, so one club can end up with three
 * men who all wear 10. Hence a list of numbers per player rather than one:
 *
 *   1. the shirt they are best known for, if nobody in that squad has it yet;
 *   2. failing that, another shirt they genuinely wore — Casemiro's 18 at
 *      United when his 5 is taken, de Gea's 13 for Spain when Kahn has the 1;
 *   3. failing that, a free number that suits the position.
 *
 * Duplicates are legal — the database has no unique index on (team, number)
 * and that is deliberate — so this could have handed everyone their famous
 * shirt and left four number 9s per club. It does not, because a squad list
 * with four 9s in it is not a squad list. Where a clash was unavoidable it is
 * left, and the squad screen says so.
 *
 * Order matters and is fixed: goalkeepers, defenders, midfielders, forwards,
 * alphabetical within each. The first player to want a number keeps it, so
 * re-running gives the same answer.
 *
 *   node scripts/season-09-jerseys.mjs [--dry] [--force]
 *
 * Without `--force` a player who already has a number is left alone.
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const dry = process.argv.includes("--dry");
const force = process.argv.includes("--force");

const SLUGS = [
  "astral-warriors",
  "beast-era-fc",
  "blaze-dominion-fc",
  "the-hate-central-fc",
  "the-destroyers-fc",
  "dream-fail-team",
  "invincible-gunners",
  "mystic-spyder",
  "nr-elite",
  "scarlet-shield-xi",
  "star-vipers-cf",
  "wretchedly-terrible-fc",
];

/**
 * Player → the shirts they have worn, best known first.
 *
 * Club numbers where a player is defined by a club, international numbers
 * where they are not. A name missing from here falls through to the pools
 * below, which is the honest outcome for someone whose number nobody would
 * recognise anyway.
 */
const SHIRTS = {
  // Goalkeepers
  "Alex Remiro": [1, 13],
  "David de Gea": [1, 13, 43],
  "David Raya": [1, 22],
  "Dominik Livaković": [1, 40],
  "Edwin van der Sar": [1, 16],
  "Gianluigi Buffon": [1, 77],
  "Gianluigi Donnarumma": [99, 1],
  "Giorgi Mamardashvili": [25, 1],
  "Gregor Kobel": [1, 33],
  "Iker Casillas": [1, 13],
  "Jan Oblak": [13, 1],
  "Joan García": [1, 25],
  "Jordan Pickford": [1, 13],
  "Juan Musso": [1, 12],
  "Julio César": [12, 1],
  "Manuel Neuer": [1, 12],
  "Marc-André ter Stegen": [1, 22],
  "Oliver Kahn": [1, 12],
  "Angelo Peruzzi": [1, 12],
  "Peter Schmeichel": [1, 16],
  "Petr Čech": [1, 33],
  "Thibaut Courtois": [1, 13],
  "Unai Simón": [1, 13],
  "Vítor Baía": [1, 99],
  "Wojciech Szczęsny": [1, 13, 25],
  "Yann Sommer": [1, 24],
  "Yassine Bounou": [1, 13],

  // Defenders
  "Aaron Wan-Bissaka": [29, 19],
  "Achraf Hakimi": [2, 5],
  "Alejandro Grimaldo": [20, 3],
  "Albert Ferrer": [2, 15],
  "Alessandro Bastoni": [95, 2],
  "Alessandro Costacurta": [5, 24],
  "Alessandro Nesta": [13, 4],
  "Alphonso Davies": [19, 12],
  "Amir Rrahmani": [13, 5],
  "Andy Robertson": [26, 3],
  "Antonio Rüdiger": [22, 2],
  "Antonio Silva": [3, 4],
  "Ben White": [4, 2],
  Bremer: [3, 4],
  Cafu: [2, 4],
  "Carles Puyol": [5, 4],
  "Carlos Augusto": [30, 3],
  "Cristhian Mosquera": [2, 15],
  "Dani Carvajal": [2, 15],
  "Daniel Van Buyten": [5, 4],
  "David Alaba": [4, 27],
  "Dean Huijsen": [24, 34],
  "Éder Militão": [3, 17],
  "Eric Dier": [15, 4],
  "Fabio Cannavaro": [5, 4],
  "Facundo Medina": [24, 4],
  "Facundo Torres": [17, 11],
  "Federico Dimarco": [32, 3],
  "Ferland Mendy": [23, 15],
  "Fikayo Tomori": [23, 31],
  "Franco Baresi": [6, 5],
  "Francesco Acerbi": [15, 33],
  "Franz Beckenbauer": [5, 4],
  "Gabriel Magalhães": [6, 5],
  "Gianluca Zambrotta": [19, 4],
  "Giorgio Chiellini": [3, 14],
  "Giovanni van Bronckhorst": [3, 5],
  "Illia Zabarnyi": [27, 6],
  "Ivan Cordoba": [2, 4],
  "Javier Zanetti": [4, 2],
  "João Cancelo": [7, 27, 2],
  "Jordi Alba": [18, 3],
  "Jorrel Hato": [4, 21],
  "John Stones": [5, 6],
  "José Martín Cáceres": [22, 4],
  "Joško Gvardiol": [24, 2],
  "Juan Foyth": [8, 2],
  "Jules Koundé": [23, 5],
  "Juliano Belletti": [19, 2],
  "Jurriën Timber": [12, 2],
  "Kim Min-jae": [3, 4],
  "Klaus Augenthaler": [5, 4],
  "Kyle Walker": [2, 12],
  "Lee Dixon": [2, 14],
  "Levi Colwill": [6, 26],
  "Lewis Dunk": [5, 6],
  "Lilian Thuram": [15, 2],
  "Lucas Beraldo": [35, 3],
  "Marc Cucurella": [3, 32],
  "Marc Guehi": [6, 4],
  "Marcel Desailly": [6, 4],
  "Manuel Akanji": [25, 5],
  Marquinhos: [5, 2],
  "Martin Demichelis": [6, 25],
  "Matthijs de Ligt": [4, 3],
  "Merih Demiral": [3, 28],
  "Micky van de Ven": [37, 4],
  "Mikaël Silvestre": [27, 5],
  "Nico O'Reilly": [77, 42],
  "Nico Schlotterbeck": [4, 25],
  "Nuno Mendes": [25, 3],
  "Paolo Maldini": [3, 5],
  "Pau Cubarsí": [2, 33],
  "Pau Torres": [14, 4],
  "Paulo Diaz": [4, 6],
  Pepe: [3, 33],
  "Philipp Lahm": [21, 16],
  "Pierre Kalulu": [15, 20],
  "Raphaël Varane": [4, 19],
  "Reece James": [24, 2],
  "Riccardo Calafiori": [33, 2],
  "Riccardo Ferri": [5, 6],
  "Rio Ferdinand": [5, 6],
  "Robert Carlos": [3, 6],
  "Robin Le Normand": [24, 3],
  "Ronald Araújo": [4, 6],
  "Rúben Dias": [3, 6],
  "Sergi Cardona": [3, 24],
  "Stefan de Vrij": [6, 3],
  "Sven Botman": [4, 6],
  "Takehiro Tomiyasu": [18, 5],
  "Theo Hernández": [19, 3],
  "Tony Adams": [6, 5],
  "Trent Alexander-Arnold": [66, 12],
  "Virgil van Dijk": [4, 6],
  "William Saliba": [2, 12],
  "Willian Pacho": [51, 4],

  // Midfielders
  "Alexis Mac Allister": [10, 24],
  "Andrea Pirlo": [21, 11],
  "Andrés Iniesta": [8, 6],
  "Arda Güler": [15, 10],
  "Aurélien Tchouaméni": [14, 18],
  "Bastian Schweinsteiger": [31, 7],
  "Benjamin Cremaschi": [30, 8],
  "Bernardo Silva": [20, 10],
  "Boubacar Kamara": [18, 4],
  "Bruno Fernandes": [8, 18],
  "Bruno Guimarães": [39, 5],
  "Bryan Robson": [7, 10],
  Casemiro: [5, 18, 14],
  "Claude Makelele": [6, 4],
  "Clarence Seedorf": [10, 4],
  "Cole Palmer": [20, 10],
  "Dani Olmo": [20, 7],
  "Daniele De Rossi": [16, 4],
  "David Beckham": [7, 23],
  "Declan Rice": [41, 4],
  "Denis Zakaria": [8, 6],
  "Dominik Szoboszlai": [8, 10],
  Edmílson: [4, 18],
  "Eduardo Camavinga": [12, 6],
  "Emmanuel Petit": [17, 4],
  "Enzo Fernandez": [8, 24],
  Fabinho: [3, 6],
  "Federico Valverde": [8, 15],
  "Felix Nmecha": [8, 27],
  "Fermín López": [16, 32],
  "Florian Wirtz": [10, 7],
  "Francesco Totti": [10, 20],
  "Franck Ribéry": [7, 22],
  "Frank Lampard": [8, 18],
  "Frank Rijkaard": [4, 8],
  "Freddie Ljungberg": [8, 11],
  "Frenkie de Jong": [21, 8],
  Gavi: [6, 30],
  "Gennaro Gattuso": [8, 4],
  "Gianfranco Zola": [25, 10],
  "Kevin De Bruyne": [17, 7],
  "Gilberto Silva": [19, 4],
  "Granit Xhaka": [34, 8],
  Guti: [14, 8],
  "Hakan Çalhanoğlu": [20, 10],
  Hoenes: [14, 9],
  "İlkay Gündoğan": [8, 19],
  Isco: [22, 10],
  "Jack Wilshere": [10, 19],
  "Jamal Musiala": [42, 10],
  "João Neves": [87, 27],
  "Jordan Henderson": [14, 8],
  "Joshua Kimmich": [6, 32],
  "Jude Bellingham": [5, 22],
  Joelinton: [7, 9],
  Kaká: [22, 10],
  Koke: [6, 8],
  "Lothar Matthäus": [10, 8],
  "Luka Modrić": [10, 14],
  "Mandela Keita": [21, 8],
  "Mario Götze": [10, 19],
  "Martin Ødegaard": [8, 21],
  "Martin Zubimendi": [36, 4],
  "Massimo Ambrosini": [23, 8],
  "Matias Soule": [18, 11],
  "Mateo Kovačić": [8, 10],
  "Mikel Merino": [23, 8],
  "Moises Caicedo": [25, 8],
  "Morgan Rogers": [27, 8],
  "N’Golo Kanté": [7, 13],
  Nakata: [7, 10],
  "Nico Paz": [10, 14],
  "Nicolò Barella": [23, 18],
  "Orkun Kökçü": [10, 8],
  "Park Ji-sung": [13, 7],
  "Patrick Vieira": [4, 8],
  "Paul Pogba": [6, 10],
  "Paul Scholes": [18, 8],
  "Pavel Nedvěd": [11, 10],
  Pedri: [8, 16],
  "Pep Guardiola": [4, 6],
  "Phil Foden": [47, 11],
  "Piotr Zieliński": [20, 7],
  "Rafael Van der Vaart": [23, 10],
  "Raúl González": [7, 10],
  Rivaldo: [10, 11],
  "Robert Pires": [7, 11],
  "Roberto Donadoni": [7, 10],
  Rodri: [16, 5],
  "Ronaldinho Gaúcho": [10, 80],
  "Rúben Neves": [8, 18],
  "Rui Costa": [10, 20],
  "Ruud Gullit": [10, 4],
  "Ryan Gravenberch": [38, 18],
  "Sandro Tonali": [8, 4],
  Serginho: [27, 11],
  "Sergio Busquets": [5, 16],
  "Stefano Fiore": [10, 7],
  "Steven Gerrard": [8, 17],
  "Tijjani Reijnders": [14, 8],
  "Tomáš Rosický": [7, 10],
  Vitinha: [17, 20],
  "Warren Zaïre-Emery": [33, 27],
  "Wesley Sneijder": [10, 23],
  "Xabi Alonso": [14, 8],
  "Xavi Hernández": [6, 24],
  "Xavi Simons": [7, 20],
  "Yarnick Carrasco": [11, 21],
  Zico: [10, 8],

  // Forwards
  Adriano: [10, 7],
  "Ademola Lookman": [11, 17],
  "Alessandro Del Piero": [10, 7],
  "Alexander Sørloth": [19, 9],
  "Andriy Shevchenko": [7, 76],
  "Andy Cole": [9, 17],
  "Antoine Griezmann": [7, 8],
  Bebeto: [7, 11],
  "Benjamin Šeško": [30, 9],
  "Bojan Krkić": [27, 11],
  "Bukayo Saka": [7, 77],
  "Christian Pulisic": [11, 10],
  "Cristiano Ronaldo": [7, 9],
  "Darwin Núñez": [9, 27],
  "David Villa": [7, 9],
  Denílson: [7, 11],
  "Denis Law": [10, 9],
  "Dennis Bergkamp": [10, 25],
  "Désiré Doué": [14, 10],
  "Didier Drogba": [11, 15],
  "Diego Forlán": [10, 7],
  "Diego Maradona": [10, 7],
  "Dimitar Berbatov": [9, 10],
  "Diogo Jota": [20, 18],
  "Dirk Kuyt": [18, 11],
  "Dušan Vlahović": [9, 7],
  "Dwight Yorke": [19, 9],
  "Eberechi Eze": [10, 7],
  "Eden Hazard": [10, 7],
  "Edinson Cavani": [7, 21],
  "El-Hadji Diouf": [11, 15],
  Endrick: [16, 9],
  "Eric Cantona": [7, 12],
  "Erling Haaland": [9, 11],
  Estevao: [41, 12],
  "Fernando Torres": [9, 19],
  "Ferran Torres": [7, 11],
  "Gabriel Batistuta": [9, 10],
  "Gabriel Jesus": [9, 33],
  "Gabriel Martinelli": [11, 35],
  "Gareth Bale": [11, 9],
  "George Best": [7, 11],
  "Gerd Müller": [9, 13],
  "Gonçalo Ramos": [9, 88],
  "Harvey Barnes": [15, 7],
  "Hristo Stoichkov": [8, 10],
  "Jack Grealish": [10, 18],
  "Jan koller": [9, 22],
  "Johan Cruyff": [14, 9],
  "João Félix": [7, 11],
  "Julián Álvarez": [19, 9],
  "Kai Havertz": [29, 7],
  "Karim Benzema": [9, 19],
  "Karl-Heinz Rummenigge": [11, 9],
  "Khvicha Kvaratskhelia": [7, 77],
  "Kylian Mbappé": [10, 7, 29],
  "Lamine Yamal": [10, 19],
  "Lautaro Martínez": [10, 22],
  "Leandro Trossard": [19, 9],
  "Leroy Sané": [10, 19],
  "Lionel Messi": [10, 30],
  "Luis Díaz": [7, 23],
  "Luis Garcia": [10, 17],
  "Luis Suárez": [9, 7],
  "Luís Figo": [7, 10],
  "Marco Reus": [11, 21],
  "Marcus Rashford": [10, 19],
  "Marcus Thuram": [9, 19],
  "Mason Greenwood": [10, 11],
  "Mauro Icardi": [9, 10],
  "Memphis Depay": [10, 9],
  "Michael Olise": [7, 17],
  "Michael Owen": [10, 7],
  "Mikel Oyarzabal": [10, 7],
  "Miroslav Klose": [11, 9],
  "Mohamed Salah": [11, 74],
  "Neymar Jr": [10, 11],
  "Omar Marmoush": [7, 14],
  "Ousmane Dembélé": [10, 7],
  "Paul Onuachu": [9, 21],
  "Paulo Dybala": [21, 10],
  Pelé: [10, 9],
  "Pierre-Emerick Aubameyang": [14, 17],
  "Rafa Silva": [27, 10],
  "Rafael Leão": [10, 17],
  "Randal Kolo Muani": [23, 9],
  Raphinha: [11, 22],
  "Rasmus Højlund": [9, 11],
  "Robert Lewandowski": [9, 12],
  Rodrygo: [11, 21],
  "Roy Makaay": [10, 9],
  "Safee Sali": [10, 20],
  "Samuel Eto'o": [9, 14],
  Savinho: [26, 11],
  "Semih Kılıçsoy": [9, 39],
  "Serhou Guirassy": [9, 13],
  "Shinji Okazaki": [9, 20],
  "Son Heung-min": [7, 11],
  "Thomas Müller": [25, 13],
  "Viktor Gyökeres": [9, 14],
  "Victor Osimhen": [9, 45],
  "Vinícius Júnior": [7, 20],
  "Wayne Rooney": [10, 9],
  "Zlatan Ibrahimović": [11, 10],
};

/**
 * Who gets first refusal.
 *
 * Alphabetical order gave Maradona the 11 and left Pelé with nothing, because
 * a Costacurta earlier in the list had already taken the 10. Some numbers are
 * part of a player rather than merely worn by them, and those people are dealt
 * with first, in this order. Everyone else follows.
 *
 * Only matters when two of them are in the same squad and want the same shirt,
 * which is why the order within this list is itself deliberate: the older claim
 * comes first, so Pelé keeps the 10 and the modern 10 takes his second number.
 */
const ICONIC = [
  // The 10s, oldest claim first, because this is the number that collides.
  "Pelé",
  "Diego Maradona",
  "Zico",
  "Johan Cruyff",
  "Francesco Totti",
  "Alessandro Del Piero",
  "Ronaldinho Gaúcho",
  "Rui Costa",
  "Rivaldo",
  "Lothar Matthäus",
  "Ruud Gullit",
  "Clarence Seedorf",
  "Wesley Sneijder",
  "Lionel Messi",
  "Neymar Jr",
  "Wayne Rooney",
  "Luka Modrić",
  "Kylian Mbappé",
  "Dennis Bergkamp",
  "Eden Hazard",
  "Michael Owen",
  "Denis Law",
  "Memphis Depay",
  "Jack Grealish",
  "Lamine Yamal",
  "Rafael Leão",
  "Marcus Rashford",

  // The 7s and 9s.
  "George Best",
  "Eric Cantona",
  "David Beckham",
  "Cristiano Ronaldo",
  "Luís Figo",
  "Raúl González",
  "Andriy Shevchenko",
  "Franck Ribéry",
  "Bryan Robson",
  "Antoine Griezmann",
  "Bukayo Saka",
  "Son Heung-min",
  "Gerd Müller",
  "Gabriel Batistuta",
  "Ronaldo Nazário",
  "Samuel Eto'o",
  "Robert Lewandowski",
  "Erling Haaland",
  "Karim Benzema",
  "Fernando Torres",
  "Luis Suárez",
  "Didier Drogba",
  "David Villa",
  "Victor Osimhen",

  // Defenders and keepers, where the number is nearly a name.
  "Paolo Maldini",
  "Franz Beckenbauer",
  "Franco Baresi",
  "Cafu",
  "Robert Carlos",
  "Fabio Cannavaro",
  "Carles Puyol",
  "Javier Zanetti",
  "Alessandro Nesta",
  "Giorgio Chiellini",
  "Philipp Lahm",
  "Lilian Thuram",
  "Marcel Desailly",
  "Rio Ferdinand",
  "Tony Adams",
  "Virgil van Dijk",
  "Trent Alexander-Arnold",
  "Gianluigi Buffon",
  "Iker Casillas",
  "Oliver Kahn",
  "Peter Schmeichel",
  "Edwin van der Sar",
  "Manuel Neuer",
  "Vítor Baía",
  "Petr Čech",
  "Gianluigi Donnarumma",
  "Thibaut Courtois",
  "Jan Oblak",

  // Midfields that own a shirt.
  "Andrés Iniesta",
  "Xavi Hernández",
  "Sergio Busquets",
  "Andrea Pirlo",
  "Gennaro Gattuso",
  "Kaká",
  "Frank Rijkaard",
  "Patrick Vieira",
  "Claude Makelele",
  "Steven Gerrard",
  "Frank Lampard",
  "Paul Scholes",
  "Xabi Alonso",
  "Paul Pogba",
  "Bastian Schweinsteiger",
  "Pavel Nedvěd",
  "Robert Pires",
  "Emmanuel Petit",
  "Daniele De Rossi",
  "Rodri",
  "Jude Bellingham",
  "Kevin De Bruyne",
  "Jamal Musiala",
  "Phil Foden",
  "Bruno Fernandes",
  "Martin Ødegaard",
  "N’Golo Kanté",
  "Casemiro",
  "Pedri",
  "Vinícius Júnior",
  "Mohamed Salah",
  "Miroslav Klose",
  "Thomas Müller",
  "Marco Reus",
  "Gareth Bale",
  "Zlatan Ibrahimović",
  "Hristo Stoichkov",
  "Bebeto",
  "Karl-Heinz Rummenigge",
  "Adriano",
  "Dimitar Berbatov",
  "Dwight Yorke",
];

/** Where somebody nobody has heard of ends up, by position. */
const POOLS = {
  GK: [1, 12, 13, 22, 23, 25, 30, 31, 40, 50],
  DF: [2, 3, 4, 5, 6, 15, 16, 21, 24, 26, 27, 28, 32, 33, 34, 35, 44],
  MF: [8, 10, 14, 16, 17, 18, 19, 20, 21, 24, 28, 29, 36, 37],
  FW: [7, 9, 11, 17, 19, 20, 22, 23, 27, 29, 30, 38, 39, 45],
};

/** After the pool, anything free at all — 99 shirts, at most 38 players. */
const ANY = Array.from({ length: 99 }, (_, i) => i + 1);

const ORDER = { GK: 0, DF: 1, MF: 2, FW: 3 };
const claim = (name) => {
  const at = ICONIC.indexOf(name);
  return at === -1 ? ICONIC.length : at;
};

// ---------------------------------------------------------------------------

const { data: teams } = await db.from("teams").select("id, name, slug").in("slug", SLUGS);
const { data: players } = await db
  .from("players")
  .select("id, name, position, jersey_no, team_id");

const unknown = new Set(
  players
    .filter((p) => teams.some((t) => t.id === p.team_id) && !SHIRTS[p.name])
    .map((p) => p.name),
);

console.log(`${dry ? "Dry run — nothing is written.\n" : ""}`);

let written = 0;
let kept = 0;
let improvised = 0;
let failures = 0;

for (const slug of SLUGS) {
  const team = teams.find((t) => t.slug === slug);
  const squad = players
    .filter((p) => p.team_id === team.id)
    .sort(
      (a, b) =>
        claim(a.name) - claim(b.name) ||
        ORDER[a.position] - ORDER[b.position] ||
        a.name.localeCompare(b.name),
    );

  const taken = new Set();
  const assignments = [];

  // Numbers already worn are claimed first, so `--force` off means nothing moves.
  if (!force) for (const p of squad) if (p.jersey_no) taken.add(p.jersey_no);

  const waiting = squad.filter((p) => force || !p.jersey_no);
  kept += squad.length - waiting.length;

  /*
    Three passes, because one was not enough.

    Going player by player, Griezmann reached 9 by improvising — his 7 and 8
    both gone — one line before Haaland asked for it, and Depay took the 7 that
    George Best was still waiting for. A shirt somebody is known for should not
    be lost to somebody who was only filling a gap. So every first choice is
    settled before any second choice, and every second choice before anything
    is invented.
  */
  const chosen = new Map();

  for (const player of waiting) {
    const first = (SHIRTS[player.name] ?? [])[0];
    if (first && !taken.has(first)) {
      taken.add(first);
      chosen.set(player.id, { number: first, how: "" });
    }
  }

  for (const player of waiting) {
    if (chosen.has(player.id)) continue;
    const number = (SHIRTS[player.name] ?? []).slice(1).find((n) => !taken.has(n));
    if (number) {
      taken.add(number);
      chosen.set(player.id, { number, how: "second choice" });
    }
  }

  for (const player of waiting) {
    if (chosen.has(player.id)) continue;
    const number =
      POOLS[player.position].find((n) => !taken.has(n)) ?? ANY.find((n) => !taken.has(n));

    if (!number) {
      // 99 numbers and at most 38 players, so this cannot happen — but a
      // squad with a silent gap in it would be worse than a loud failure.
      failures += 1;
      console.log(`  ${team.name}: ${player.name} — nothing left to give`);
      continue;
    }

    taken.add(number);
    improvised += 1;
    chosen.set(player.id, {
      number,
      how: SHIRTS[player.name] ? "improvised" : "no known shirt",
    });
  }

  for (const player of waiting) {
    const pick = chosen.get(player.id);
    if (pick) assignments.push({ player, ...pick });
  }

  if (!dry) {
    for (const { player, number } of assignments) {
      const { error } = await db
        .from("players")
        .update({ jersey_no: number })
        .eq("id", player.id);
      if (error) {
        failures += 1;
        console.log(`  ${team.name}: ${player.name} — ${error.message}`);
      } else written += 1;
    }
  } else written += assignments.length;

  const shown = assignments
    .sort((a, b) => a.number - b.number)
    .map(
      ({ player, number, how }) =>
        `${number} ${player.name}${how === "no known shirt" ? "*" : ""}`,
    )
    .join(", ");
  console.log(`\n## ${team.name} (${assignments.length})\n   ${shown}`);
}

if (unknown.size > 0) {
  console.log(
    `\n${unknown.size} with no shirt on record, numbered from the position pool (marked *):`,
  );
  console.log("  ", [...unknown].sort().join(", "));
}

console.log(
  `\n${written} numbered, ${kept} left as they were, ${improvised} improvised` +
    (failures > 0 ? `, ${failures} FAILED.` : "."),
);
process.exit(failures === 0 ? 0 : 1);
