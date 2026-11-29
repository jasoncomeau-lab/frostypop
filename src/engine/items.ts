// Item catalogue. Every unlockable thing in the game is one row here.
// Changing a price or a flavour is a data change, not a code change.

export type Category =
  | 'flavour'
  | 'topping'
  | 'face'
  | 'coating'
  | 'mould'
  | 'stick'
  | 'background';

export interface Item {
  id: string;
  category: Category;
  name: string;
  colour: string;
  cost: number;
  free: boolean;
}

export const PRICES: Record<Category, number> = {
  flavour: 50,
  topping: 75,
  face: 40,
  coating: 100,
  mould: 150,
  stick: 25,
  background: 60,
};

type Row = [id: string, name: string, colour: string];

function group(category: Category, free: Row[], locked: Row[]): Item[] {
  const make = (r: Row, isFree: boolean): Item => ({
    id: r[0],
    category,
    name: r[1],
    colour: r[2],
    cost: isFree ? 0 : PRICES[category],
    free: isFree,
  });
  return [...free.map((r) => make(r, true)), ...locked.map((r) => make(r, false))];
}

export const ITEMS: Item[] = [
  ...group(
    'flavour',
    [
      ['apple', 'Apple', '#8BD14E'],
      ['banana', 'Banana', '#FFE15C'],
      ['berry', 'Berry', '#9B59D0'],
      ['cherry', 'Cherry', '#D62246'],
      ['candy', 'Candy', '#FF8BD1'],
    ],
    [
      ['strawberry', 'Strawberry', '#F0527E'],
      ['mango', 'Mango', '#FFB52E'],
      ['blueberry', 'Blueberry', '#4F63D8'],
      ['lime', 'Lime', '#B5E04A'],
      ['orange', 'Orange', '#FF8A2B'],
      ['grape', 'Grape', '#7A3E9D'],
      ['watermelon', 'Watermelon', '#FF5C70'],
      ['lemon', 'Lemon', '#FFF27A'],
    ],
  ),
  ...group(
    'topping',
    [
      ['rainbow-sprinkles', 'Rainbow sprinkles', '#5568D8'],
      ['choc-chips', 'Chocolate chips', '#6B3F2A'],
      ['coconut', 'Coconut', '#FFFFFF'],
      ['candy-stars', 'Candy stars', '#FFB52E'],
    ],
    [
      ['candy-hearts', 'Candy hearts', '#FF5C8A'],
      ['marshmallows', 'Mini marshmallows', '#FFE4EE'],
      ['gummy-bears', 'Gummy bears', '#FF8A2B'],
      ['silver-pearls', 'Silver pearls', '#D9DEE8'],
      ['biscuit-crumbs', 'Crushed biscuit', '#D9A15E'],
    ],
  ),
  ...group(
    'face',
    [
      ['face-happy', 'Happy face', '#33223F'],
      ['face-wink', 'Wink', '#33223F'],
      ['face-hearts', 'Heart eyes', '#E0304E'],
    ],
    [
      ['face-silly', 'Silly tongue', '#33223F'],
      ['face-sleepy', 'Sleepy', '#33223F'],
      ['face-sunglasses', 'Sunglasses', '#33223F'],
      ['cat-ears', 'Cat ears', '#FF9CB8'],
      ['bow', 'Bow', '#E0304E'],
      ['party-hat', 'Party hat', '#5568D8'],
      ['snowflake', 'Snowflake', '#9AD7FF'],
    ],
  ),
  ...group(
    'coating',
    [
      ['milk-choc', 'Milk chocolate', '#7A4A2E'],
      ['white-choc', 'White chocolate', '#FFF3DA'],
    ],
    [
      ['dark-choc', 'Dark chocolate', '#4A2A1A'],
      ['strawberry-glaze', 'Strawberry glaze', '#FF9CB8'],
      ['blue-frosting', 'Blue frosting', '#9AD7FF'],
    ],
  ),
  ...group(
    'mould',
    [
      ['classic', 'Classic', '#7FB3C8'],
      ['rocket', 'Rocket', '#7FB3C8'],
      ['heart', 'Heart', '#7FB3C8'],
    ],
    [
      ['star', 'Star', '#7FB3C8'],
      ['twin', 'Twin pop', '#7FB3C8'],
      ['cat', 'Cat', '#7FB3C8'],
      ['dino', 'Dinosaur', '#7FB3C8'],
      ['arch', 'Rainbow arch', '#7FB3C8'],
    ],
  ),
  ...group(
    'stick',
    [
      ['plain', 'Plain', '#E8BE86'],
      ['striped', 'Striped', '#E8BE86'],
    ],
    [
      ['polka', 'Polka dot', '#E8BE86'],
      ['rainbow', 'Rainbow', '#E8BE86'],
      ['gold', 'Gold', '#E8C24A'],
      ['glitter', 'Glitter', '#C9B6F2'],
    ],
  ),
  ...group(
    'background',
    [
      ['kitchen', 'Pastel kitchen', '#DDF3EA'],
      ['beach', 'Beach', '#BDE8F5'],
    ],
    [
      ['snowy-night', 'Snowy night', '#2E3A66'],
      ['candy-land', 'Candy land', '#FFD6EC'],
      ['christmas', 'Christmas', '#2F6B4A'],
    ],
  ),
];

const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export function item(id: string): Item {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown item: ${id}`);
  return found;
}

export function hasItem(id: string): boolean {
  return BY_ID.has(id);
}

export function itemsIn(category: Category): Item[] {
  return ITEMS.filter((i) => i.category === category);
}

export const FREE_ITEM_IDS: string[] = ITEMS.filter((i) => i.free).map((i) => i.id);
