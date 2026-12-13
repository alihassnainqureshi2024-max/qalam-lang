// The colours the drawing pen (qalam) understands, by their Roman Urdu names.
//
// This is shared data: the rang() built-in uses it to check a colour name and
// turn it into a real colour, and the playground uses the same colour to paint.
// Keeping it here (not in builtins or the website) means the names and the
// colours stay the same everywhere.
//
// No Node-only APIs, so this runs in the terminal and in the browser alike.

export const COLOURS = Object.freeze({
  laal: '#e23b3b', //     red
  neela: '#2d7ff9', //    blue
  hara: '#2bb24c', //     green
  peela: '#f4c20d', //    yellow
  naarangi: '#f2881f', // orange
  gulaabi: '#ec5fa6', //  pink
  jamuni: '#8b4fd0', //   purple
  bhoora: '#94633f', //   brown
  kaala: '#1f2933', //    black
  safaid: '#ffffff', //   white
  saleti: '#9aa3ad', //   grey
  aasmani: '#58c6f0', //  sky blue
});

// The names on their own, for error hints ("yeh rang mojood hain: ...").
export const COLOUR_NAMES = Object.freeze(Object.keys(COLOURS));
