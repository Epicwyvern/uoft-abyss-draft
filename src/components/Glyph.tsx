/**
 * The game's button glyphs: flat, filled pictograms, one colour, no outlines and no inner detail,
 * like the green figure on Party Setup's Quick Setup. They sit in the dark disc (<Glyph>), coloured
 * by what the button does, in action pills and icon buttons alike. docs/DESIGN_GUIDELINES.md, Buttons.
 */
const GLYPHS = {
  /** A four-point star: start something new (Start a draft). */
  spark: 'M12 1.8Q13.7 10.3 22.2 12 13.7 13.7 12 22.2 10.3 13.7 1.8 12 10.3 10.3 12 1.8Z',
  /** A page with its corner folded over: a file (Load a draft). */
  page: 'M6.5 2.5H13V7.5A1.5 1.5 0 0014.5 9H19.5V20A1.5 1.5 0 0118 21.5H6.5A1.5 1.5 0 015 20V4A1.5 1.5 0 016.5 2.5ZM15 2.9L19.1 7H15Z',
  /** The game's party figure (Quick Setup): the match or a team. */
  party: 'M12 2.2A3.3 3.3 0 1112 8.8 3.3 3.3 0 0112 2.2ZM5.2 10.4H18.8L12 21.8Z',
  /** Play: hear or watch something (Test a line). */
  play: 'M7 3.8L20 12 7 20.2Z',
  /** Two sliders: settings. */
  sliders: 'M2.5 6.75H21.5V9.25H2.5ZM2.5 14.75H21.5V17.25H2.5ZM8 4A4 4 0 1 1 8 12 4 4 0 1 1 8 4ZM16 12A4 4 0 1 1 16 20 4 4 0 1 1 16 12Z',
  /** The game's return arrow: back (blue). */
  back: 'M9.5 4L3 9.5 9.5 15V11.5H14A3.5 3.5 0 0 1 14 18.5H8V21.5H14A6.5 6.5 0 0 0 14 8.5H9.5Z',
  /** A bold X: back out (blue). button.cancel draws its own X in CSS. */
  close: 'M5.6 3.5L12 9.9 18.4 3.5 20.5 5.6 14.1 12 20.5 18.4 18.4 20.5 12 14.1 5.6 20.5 3.5 18.4 9.9 12 3.5 5.6Z',
  /** A bin: throw away (button.danger draws it in red; the same path is in styles.css). */
  trash: 'M9 2.5H15V4.5H20V7H4V4.5H9ZM5.5 8.5H18.5L17.3 20.2A1.5 1.5 0 0 1 15.8 21.5H8.2A1.5 1.5 0 0 1 6.7 20.2Z',
  /** A ring that comes round to an arrowhead: make it again (New link). */
  refresh: 'M19.25 9.62A8 8 0 1 1 10.61 5.12L10.24 3L15.39 5.75 11.49 10.09 11.11 7.98A5.1 5.1 0 1 0 16.62 10.84Z',
  /** Two arrows passing each other: trade places (Swap Heads and Tails). */
  swap: 'M3 6H14.5V2.5L21 7.5 14.5 12.5V9H3ZM21 15H9.5V11.5L3 16.5 9.5 21.5V18H21Z',
  /** A heart: thanks (Credits and thanks). */
  heart: 'M12 21.3L10.6 20C5.4 15.3 2 12.2 2 8.4 2 5.3 4.4 2.9 7.5 2.9 9.2 2.9 10.9 3.7 12 5 13.1 3.7 14.8 2.9 16.5 2.9 19.6 2.9 22 5.3 22 8.4 22 12.2 18.6 15.3 13.4 20Z',
  /** An hourglass: let a timer run (Resume prep time). */
  hourglass: 'M5 2.5H19V5H17.6Q17.2 9.6 13.6 12 17.2 14.4 17.6 19H19V21.5H5V19H6.4Q6.8 14.4 10.4 12 6.8 9.6 6.4 5H5Z',
  /** Two bars: stop a timer where it is (Pause). */
  pause: 'M6 4H10.5V20H6ZM13.5 4H18V20H13.5Z',
  /** A box with an arrow leaving it: opens in a new window or tab (Open). Says where, not what kind. */
  external: 'M3 6.5A1.5 1.5 0 014.5 5H11V7.5H5.5V18.5H16.5V13H19V19.5A1.5 1.5 0 0117.5 21H4.5A1.5 1.5 0 013 19.5ZM13.5 2.5H21.5V10.5L18.6 7.6 12.4 13.8 10.2 11.6 16.4 5.4Z',
};
export type GlyphName = keyof typeof GLYPHS;

/** What the button does, which sets the glyph's colour: forward yellow, help green, back out blue, destroy red. */
export type GlyphTone = 'forward' | 'help' | 'cancel' | 'destroy';

/** The glyph alone, in the current colour. */
export function GlyphIcon({ name }: { name: GlyphName }) {
  return (
    <svg className="g-glyph" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={GLYPHS[name]} />
    </svg>
  );
}

/** The dark disc and its coloured glyph: first inside a `button.action`, or the whole of a `button.round`. */
export function Glyph({ name, tone = 'help' }: { name: GlyphName; tone?: GlyphTone }) {
  return (
    <i className={`g-disc ${tone}`} aria-hidden>
      <GlyphIcon name={name} />
    </i>
  );
}
