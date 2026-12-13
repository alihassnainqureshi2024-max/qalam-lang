// Every Qalam error message lives here, in Roman Urdu, each with a hint
// (ishaara). Keeping them in one file means the whole language speaks to the
// student in one consistent voice, and we can improve the wording in one
// place.
//
// This file uses no Node-only APIs, so it runs in the terminal and in the
// browser alike.

// One error type for the whole language. It carries where the problem is
// (line and column) so later we can point a ^ at the exact spot (Phase 5).
export class QalamError extends Error {
  constructor(message, { hint = '', line = null, column = null, stage = 'lexer' } = {}) {
    super(message);
    this.name = 'QalamError';
    this.isQalamError = true; // easy to check, survives bundling
    this.hint = hint;
    this.line = line;
    this.column = column;
    this.stage = stage; // 'lexer' | 'parser' | 'runtime'
  }
}

// --- Lexer errors -----------------------------------------------------------

// A character Qalam does not understand, e.g. @ or $.
export function lexUnknownChar(char, line, column) {
  return new QalamError(`Yeh nishaan samajh nahi aaya: '${char}'`, {
    hint: 'Qalam in nishaanon ko samajhta hai: + - * / % = == != < > <= >= ( ) { } [ ] aur comma (,).',
    line,
    column,
    stage: 'lexer',
  });
}

// A text value that was opened with " but never closed.
export function lexUnterminatedString(line, column) {
  return new QalamError('Text (lafz) band nahi hua -- aakhir mein " nahi mila.', {
    hint: 'Har text ko double quote se shuru aur khatam karein, jaise "Assalam". Text ek hi line par rakhein.',
    line,
    column,
    stage: 'lexer',
  });
}

// A backslash escape inside a text that we do not recognise, e.g. "\q".
export function lexBadEscape(char, line, column) {
  return new QalamError(`Text ke andar '\\${char}' ek ghalat escape hai.`, {
    hint: 'Sirf yeh escape chalte hain: \\n (nayi line), \\t (tab), \\" (quote), \\\\ (backslash).',
    line,
    column,
    stage: 'lexer',
  });
}

// --- Showing an error -------------------------------------------------------

// Turn an error into friendly Roman Urdu text for the terminal.
// (Phase 5 will add the source line and a ^ marker under the exact column.)
export function formatError(err) {
  if (!err || !err.isQalamError) {
    // Not one of ours -- show it plainly so bugs are not hidden.
    return `Andaruni masla: ${err && err.message ? err.message : err}`;
  }
  const where = err.line != null ? ` (line ${err.line})` : '';
  let out = `Masla${where}: ${err.message}`;
  if (err.hint) out += `\nIshaara: ${err.hint}`;
  return out;
}
