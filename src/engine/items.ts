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
  /** Seasonal items can only be got while their event is on, and are kept forever. */
  event?: EventId;
  /** Only given as an event gift (advent door, birthday box); never sold. */
  giftOnly?: boolean;
  /** A rare chase item: year-round, special art, priced well above the rest. */
  rare?: boolean;
}

export type EventId = 'christmas' | 'birthday' | 'valentine' | 'easter' | 'halloween';

export const PRICES: Record<Category, number> = {
  flavour: 50,
  topping: 75,
  face: 40,
  coating: 100,
  mould: 150,
  stick: 25,
  background: 60,
};

/** Rare chase items cost well over the normal price in each section. */
export const RARE_PRICES: Record<Category, number> = {
  flavour: 200,
  topping: 250,
  face: 150,
  coating: 300,
  mould: 400,
  stick: 120,
  background: 250,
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
    ],
  ),
];

function rare(category: Category, rows: Row[]): Item[] {
  return rows.map(([id, name, colour]) => ({ id, category, name, colour, cost: RARE_PRICES[category], free: false, rare: true }));
}

/** Two rare chase items in every section. */
export const RARE_ITEMS: Item[] = [
  ...rare('flavour', [
    ['galaxy', 'Galaxy', '#3A2A7A'],
    ['unicorn-swirl', 'Unicorn Swirl', '#FFD6F0'],
  ]),
  ...rare('topping', [
    ['gold-leaf', 'Gold leaf', '#E8C24A'],
    ['diamond-sprinkles', 'Diamond sprinkles', '#BFEAFF'],
  ]),
  ...rare('face', [
    ['face-starstruck', 'Starstruck face', '#FFB52E'],
    ['unicorn-horn', 'Unicorn horn', '#F7D774'],
  ]),
  ...rare('coating', [
    ['gold-choc', 'Gold chocolate', '#D9A62E'],
    ['galaxy-glaze', 'Galaxy glaze', '#2B1F5C'],
  ]),
  ...rare('mould', [
    ['crown-mould', 'Crown', '#E8C24A'],
    ['diamond', 'Diamond', '#9FE0FF'],
  ]),
  ...rare('stick', [
    ['crystal-stick', 'Crystal', '#BFEAFF'],
    ['neon-stick', 'Neon', '#FF4FD8'],
  ]),
  ...rare('background', [
    ['aurora', 'Aurora sky', '#14244A'],
    ['underwater', 'Under the sea', '#2E8FC4'],
  ]),
];

ITEMS.push(...RARE_ITEMS);

function seasonal(event: EventId, category: Category, rows: Row[], giftOnly = false): Item[] {
  return rows.map(([id, name, colour]) => ({
    id,
    category,
    name,
    colour,
    cost: giftOnly ? 0 : PRICES[category],
    free: false,
    event,
    ...(giftOnly ? { giftOnly: true } : {}),
  }));
}

/** Christmas and birthday items. */
export const SEASONAL_ITEMS: Item[] = [
  // Christmas: in the Christmas shop tab and the advent calendar
  ...seasonal('christmas', 'flavour', [
    ['candy-cane', 'Candy Cane', '#F7F3F0'],
    ['gingerbread', 'Gingerbread', '#B5703A'],
    ['pavlova', 'Pavlova', '#FFF4E2'],
  ]),
  ...seasonal('christmas', 'topping', [
    ['mini-candy-canes', 'Mini candy canes', '#D62246'],
    ['holly', 'Holly', '#2F8F4E'],
    ['snowflake-sprinkles', 'Snowflake sprinkles', '#CFEFFF'],
  ]),
  ...seasonal('christmas', 'stick', [['candy-cane-stick', 'Candy cane', '#D62246']]),
  ...seasonal('christmas', 'background', [['christmas', 'Christmas', '#2F6B4A']]),
  // Christmas: only behind advent calendar doors
  ...seasonal(
    'christmas',
    'face',
    [
      ['santa-hat', 'Santa hat', '#D62246'],
      ['antlers', 'Reindeer antlers', '#8A5A3B'],
      ['bauble', 'Bauble', '#4F63D8'],
    ],
    true,
  ),
  ...seasonal('christmas', 'mould', [['tree', 'Christmas tree', '#3FA66B']], true),
  ...seasonal('christmas', 'background', [['beach-christmas', 'Beach Christmas', '#9FDDF3']], true),
  // Birthday: all inside the birthday gift box
  ...seasonal('birthday', 'flavour', [['birthday-cake', 'Birthday Cake', '#FFE8B8']], true),
  ...seasonal('birthday', 'topping', [['confetti', 'Confetti', '#FF8BD1']], true),
  ...seasonal('birthday', 'face', [['crown', 'Birthday crown', '#E8C24A']], true),
  ...seasonal('birthday', 'background', [['party', 'Party', '#FFE3F1']], true),

  // Valentine's
  ...seasonal('valentine', 'flavour', [['rose-raspberry', 'Rose Raspberry', '#E8436E']]),
  ...seasonal('valentine', 'topping', [['heart-sprinkles', 'Heart sprinkles', '#FF5C8A']]),
  ...seasonal('valentine', 'coating', [['ruby-choc', 'Ruby chocolate', '#E77A9A']]),
  ...seasonal('valentine', 'stick', [['heart-stick', 'Hearts', '#FF9CB8']]),
  ...seasonal('valentine', 'face', [['face-kiss', 'Kissy face', '#E0304E']], true),
  ...seasonal('valentine', 'background', [['love-hearts', 'Love hearts', '#FFD1DF']], true),

  // Easter
  ...seasonal('easter', 'flavour', [['choc-egg', 'Chocolate Egg', '#7A4A2E']]),
  ...seasonal('easter', 'topping', [['mini-eggs', 'Mini eggs', '#BFE3FF']]),
  ...seasonal('easter', 'coating', [['caramel', 'Caramel', '#C98B3F']]),
  ...seasonal('easter', 'stick', [['pastel-stick', 'Pastel', '#C9B6F2']]),
  ...seasonal(
    'easter',
    'face',
    [
      ['bunny-ears', 'Bunny ears', '#FFFFFF'],
      ['chick', 'Chick', '#FFD23F'],
    ],
    true,
  ),
  ...seasonal('easter', 'mould', [['egg', 'Egg', '#C9B6F2']], true),
  ...seasonal('easter', 'background', [['spring', 'Spring garden', '#DFF5D6']], true),

  // Halloween
  ...seasonal('halloween', 'flavour', [
    ['pumpkin-spice', 'Pumpkin Spice', '#F28A2E'],
    ['witch-brew', 'Witch’s Brew', '#7CC63F'],
  ]),
  ...seasonal('halloween', 'topping', [
    ['candy-corn', 'Candy corn', '#FFB52E'],
    ['spider-sprinkles', 'Spider sprinkles', '#33223F'],
  ]),
  ...seasonal('halloween', 'coating', [['slime-glaze', 'Slime glaze', '#9BDB4E']]),
  ...seasonal('halloween', 'stick', [['spooky-stick', 'Spooky', '#F28A2E']]),
  ...seasonal(
    'halloween',
    'face',
    [
      ['ghost', 'Ghost', '#FFFFFF'],
      ['face-vampire', 'Vampire face', '#33223F'],
      ['witch-hat', 'Witch hat', '#5B3A8C'],
    ],
    true,
  ),
  ...seasonal('halloween', 'mould', [['pumpkin', 'Pumpkin', '#F28A2E']], true),
  ...seasonal('halloween', 'background', [['haunted', 'Haunted night', '#3A2A5C']], true),
];

ITEMS.push(...SEASONAL_ITEMS);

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

/** The year-round catalogue (no seasonal items). */
export function regularItemsIn(category: Category): Item[] {
  return ITEMS.filter((i) => i.category === category && !i.event);
}

export const REGULAR_LOCKED: Item[] = ITEMS.filter((i) => !i.free && !i.event);

export const FREE_ITEM_IDS: string[] = ITEMS.filter((i) => i.free).map((i) => i.id);
