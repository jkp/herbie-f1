// The 2026 Formula One grid. `pace` scales car performance (game balance);
// `skill` is the driver's share of the car's potential.
export interface Team { name: string; sponsor: string; color: number; pace: number; drivers: Driver[]; livery: [number, number] } // livery: car body, accent
export interface Driver { name: string; code: string; number: number; skill: number; team: Team }

// Approximate 2026 car colours (body, accent); `color` is the TV-graphics team colour.
// Season-opening entries. Pace and skill are gameplay ratings.
const RAW: [string, string, number, number, number, number, [string, string, number, number][]][] = [
  ['Red Bull Racing', 'ORACLE', 0x1e41ff, 0x142f75, 0xef2028, 1, [['Max Verstappen', 'VER', 3, 1], ['Isack Hadjar', 'HAD', 6, 0.978]]],
  ['Ferrari', 'hp', 0xdc0000, 0xdd161e, 0xffffff, 0.995, [['Charles Leclerc', 'LEC', 16, 0.995], ['Lewis Hamilton', 'HAM', 44, 0.995]]],
  ['Mercedes', 'PETRONAS', 0x27f4d2, 0xb9bdc2, 0x00bfa7, 0.99, [['George Russell', 'RUS', 63, 0.99], ['Kimi Antonelli', 'ANT', 12, 0.985]]],
  ['Alpine', 'BWT', 0x2293d1, 0x1560bd, 0xff87bc, 0.97, [['Pierre Gasly', 'GAS', 10, 0.98], ['Franco Colapinto', 'COL', 43, 0.973]]],
  ['McLaren', 'mastercard', 0xff8000, 0xff8000, 0x222326, 0.996, [['Lando Norris', 'NOR', 1, 0.998], ['Oscar Piastri', 'PIA', 81, 0.994]]],
  ['Audi', 'Revolut', 0xe52a26, 0xb7b8b8, 0xef3826, 0.958, [['Nico Hülkenberg', 'HUL', 27, 0.985], ['Gabriel Bortoleto', 'BOR', 5, 0.977]]],
  ['Aston Martin', 'aramco', 0x006f62, 0x00594f, 0xcedc00, 0.956, [['Fernando Alonso', 'ALO', 14, 0.99], ['Lance Stroll', 'STR', 18, 0.97]]],
  ['Haas', 'TOYOTA GAZOO Racing', 0xe6e6e6, 0xf2f2f2, 0xb61c24, 0.952, [['Esteban Ocon', 'OCO', 31, 0.98], ['Oliver Bearman', 'BEA', 87, 0.978]]],
  ['Racing Bulls', 'VISA', 0x648fff, 0xf2f2f2, 0x2449cc, 0.95, [['Liam Lawson', 'LAW', 30, 0.98], ['Arvid Lindblad', 'LIN', 41, 0.97]]],
  ['Williams', 'Atlassian', 0x005aff, 0x0a2b6b, 0x37bef0, 0.94, [['Alexander Albon', 'ALB', 23, 0.98], ['Carlos Sainz', 'SAI', 55, 0.985]]],
  ['Cadillac', 'TWG AI', 0xa2a2a2, 0x202024, 0xf1f1ef, 0.946, [['Sergio Pérez', 'PER', 11, 0.98], ['Valtteri Bottas', 'BOT', 77, 0.98]]],
];

export const TEAMS: Team[] = RAW.map(([name, sponsor, color, body, accent, pace, ds]) => {
  const team: Team = { name, sponsor, color, pace, drivers: [], livery: [body, accent] };
  team.drivers = ds.map(([n, code, number, skill]) => ({ name: n, code, number, skill, team }));
  return team;
});
export const DRIVERS: Driver[] = TEAMS.flatMap(t => t.drivers);
