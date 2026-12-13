// Entirely fictional league, teams and players. Any resemblance to real people is coincidental.
import type { PlayerData, Position, TeamData } from '../sim/types';

export const LEAGUE = { name: 'Pan-Atlantic Basketball League', abbr: 'PABL' };

type R = [speed: number, shooting: number, three: number, passing: number, rebounding: number, defense: number];

function p(team: string, name: string, number: number, position: Position, heightM: number, r: R): PlayerData {
  const [speed, shooting, three, passing, rebounding, defense] = r;
  const id = team + '-' + name.toLowerCase().replace(/[^a-z]+/g, '-');
  return { id, name, number, position, heightM, ratings: { speed, shooting, three, passing, rebounding, defense } };
}

export const TEAMS: TeamData[] = [
  {
    id: 'lag',
    city: 'Lagos',
    name: 'Lightning',
    abbr: 'LAG',
    colors: { primary: '#f2b705', secondary: '#1b1b1b' },
    roster: [
      p('lag', 'Dayo Adeyemi-Cole', 3, 'PG', 1.88, [88, 78, 80, 86, 45, 70]),
      p('lag', 'Femi Olasunkanmi', 11, 'SG', 1.96, [82, 82, 84, 66, 48, 68]),
      p('lag', 'Kelechi Nwabuisi', 23, 'SF', 2.03, [78, 74, 70, 62, 62, 77]),
      p('lag', 'Bayo Ehinmore', 34, 'PF', 2.08, [70, 70, 58, 55, 78, 74]),
      p('lag', 'Chidi Ikemefuna', 50, 'C', 2.13, [62, 64, 35, 50, 86, 80]),
      p('lag', 'Sola Ayandele', 7, 'G', 1.91, [84, 72, 75, 74, 40, 64] ),
      p('lag', 'Tobi Akinrolabu', 21, 'F', 2.01, [74, 68, 62, 58, 65, 70]),
      p('lag', 'Uche Mbanefo', 44, 'C', 2.11, [60, 60, 30, 45, 80, 76]),
    ],
  },
  {
    id: 'vil',
    city: 'Vilnius',
    name: 'Wolves',
    abbr: 'VIL',
    colors: { primary: '#2e7d32', secondary: '#f5f5f5' },
    roster: [
      p('vil', 'Mantas Kalvaitis', 5, 'PG', 1.9, [84, 80, 83, 84, 44, 72]),
      p('vil', 'Rokas Daugelis', 14, 'SG', 1.97, [80, 84, 86, 64, 46, 66]),
      p('vil', 'Ignas Brazdys', 9, 'SF', 2.04, [76, 76, 74, 68, 60, 72]),
      p('vil', 'Dovydas Luksenas', 31, 'PF', 2.09, [68, 72, 66, 60, 76, 72]),
      p('vil', 'Arnas Peleckis', 42, 'C', 2.15, [58, 66, 40, 56, 88, 78]),
      p('vil', 'Eimantas Juodvalkis', 2, 'G', 1.88, [86, 70, 72, 76, 38, 66]),
      p('vil', 'Paulius Strazdelis', 18, 'F', 2.02, [72, 70, 68, 60, 64, 70]),
      p('vil', 'Karolis Venclovas', 55, 'C', 2.12, [56, 58, 28, 48, 82, 74]),
    ],
  },
  {
    id: 'hbc',
    city: 'Harbor City',
    name: 'Mariners',
    abbr: 'HBC',
    colors: { primary: '#0d47a1', secondary: '#e0e0e0' },
    roster: [
      p('hbc', 'Devon Ashgrove', 1, 'PG', 1.85, [90, 76, 78, 88, 40, 68]),
      p('hbc', 'Terrell Quimby', 12, 'SG', 1.95, [84, 80, 82, 64, 46, 70]),
      p('hbc', 'Andre Fairweather', 22, 'SF', 2.01, [80, 72, 68, 62, 60, 80]),
      p('hbc', 'Nate Holloway-Price', 33, 'PF', 2.06, [72, 68, 60, 56, 80, 76]),
      p('hbc', 'Caleb Mercer-Voss', 40, 'C', 2.16, [60, 62, 32, 52, 90, 82]),
      p('hbc', 'Isaiah Brandt', 4, 'G', 1.9, [82, 74, 76, 72, 42, 66]),
      p('hbc', 'Owen Tallis', 15, 'F', 2.03, [74, 66, 60, 58, 66, 72]),
      p('hbc', 'Marcus Delacroix-Hale', 52, 'C', 2.1, [58, 58, 26, 46, 84, 78]),
    ],
  },
  {
    id: 'srp',
    city: 'Sierra',
    name: 'Peaks',
    abbr: 'SRP',
    colors: { primary: '#6a1b9a', secondary: '#ffb300' },
    roster: [
      p('srp', 'Diego Arrabal', 8, 'PG', 1.87, [86, 78, 80, 86, 42, 68]),
      p('srp', 'Mateo Quesnel', 10, 'SG', 1.94, [82, 82, 85, 66, 44, 66]),
      p('srp', 'Rafael Ondarra', 24, 'SF', 2.02, [78, 74, 72, 64, 62, 74]),
      p('srp', 'Bruno Taveira', 32, 'PF', 2.07, [70, 70, 62, 58, 78, 74]),
      p('srp', 'Iker Salazarte', 45, 'C', 2.14, [60, 64, 36, 52, 86, 80]),
      p('srp', 'Luis Cardenal', 6, 'G', 1.89, [84, 72, 74, 74, 40, 64]),
      p('srp', 'Andres Montoliu', 19, 'F', 2.0, [74, 68, 64, 58, 64, 70]),
      p('srp', 'Pablo Ezquerra', 54, 'C', 2.12, [58, 60, 30, 46, 82, 76]),
    ],
  },
];

export function findTeam(idOrAbbr: string | null | undefined): TeamData | undefined {
  if (!idOrAbbr) return undefined;
  const k = idOrAbbr.toLowerCase();
  return TEAMS.find((t) => t.id === k || t.abbr.toLowerCase() === k);
}
