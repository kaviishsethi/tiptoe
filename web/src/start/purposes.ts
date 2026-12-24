/** What it could be for: what the button says, what the plan is told, and what gets drawn in the sand. */
export const PURPOSES = [
  {
    id: 'university',
    name: 'University',
    words: 'It’s for university.',
    draw: (pen: CanvasRenderingContext2D) => {
      stroke(pen, 'M50 18L98 40 50 62 2 40zM22 52v22c8 12 48 12 56 0V52M98 40v32');
    },
  },
  {
    id: 'home',
    name: 'A first home',
    words: 'It’s for a first home.',
    draw: (pen: CanvasRenderingContext2D) => {
      stroke(pen, 'M4 48L50 8l46 40M16 40v54h68V40M41 94V66h18v28');
    },
  },
  {
    id: 'start',
    name: 'A head start',
    words: 'It’s to give our child a head start in life.',
    draw: (pen: CanvasRenderingContext2D) => {
      stroke(pen, 'M50 98V46M50 66C48 42 30 30 4 32c2 24 20 36 46 34zM50 46C50 22 68 8 96 10c-2 26-20 38-46 36z');
    },
  },
  {
    id: 'unsure',
    name: 'Not sure yet',
    words: 'We don’t know yet what it’s for.',
    draw: (pen: CanvasRenderingContext2D) => {
      pen.font = '700 116px Gabarito, sans-serif';
      pen.textAlign = 'center';
      pen.fillText('?', 50, 92);
    },
  },
] as const;

/** How a family would take a bad year. */
export const FALLS = [
  {
    id: 'steady',
    name: 'We’d hate it',
    about: 'Keep it steady, even if it grows less.',
    words: 'A big fall would upset us, so please play it safe.',
  },
  {
    id: 'middle',
    name: 'We’d worry a bit',
    about: 'Some ups and downs are fine.',
    words: 'Some falls are fine, but a very big one would worry us.',
  },
  {
    id: 'wait',
    name: 'We’d wait it out',
    about: 'Go for growth while there’s time.',
    words: 'Big falls on the way are fine. We would wait them out.',
  },
] as const;

export type Purpose = (typeof PURPOSES)[number]['id'];
export type Fall = (typeof FALLS)[number]['id'];

function stroke(pen: CanvasRenderingContext2D, path: string) {
  pen.lineWidth = 9;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke(new Path2D(path));
}
