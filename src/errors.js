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

// --- Parser errors ----------------------------------------------------------
// `found` is a short description of the token we actually saw, e.g. "'}'",
// "file ka akhir" or "line ka akhir". The parser builds it (see parser.js).

// We needed a value (an expression) here but found something else.
export function parseExpectedExpression(found, line, column) {
  return new QalamError(`Yahan ek value (number, text, naam ya hisaab) honi chahiye thi, magar ${found} mila.`, {
    hint: 'Jaise: 72, "Assalam", marks, ya bracket mein koi hisaab jaise (2 + 3).',
    line,
    column,
    stage: 'parser',
  });
}

// An opening ( was never closed.
export function parseExpectRParen(found, line, column) {
  return new QalamError(`Bracket band nahi hua -- ')' ki zaroorat thi, magar ${found} mila.`, {
    hint: "Har '(' ke saath ek ')' hona chahiye.",
    line,
    column,
    stage: 'parser',
  });
}

// An opening [ (a list) was never closed.
export function parseExpectRBracket(found, line, column) {
  return new QalamError(`List band nahi hui -- ']' ki zaroorat thi, magar ${found} mila.`, {
    hint: 'List ko [ se shuru aur ] se khatam karein, jaise [1, 2, 3].',
    line,
    column,
    stage: 'parser',
  });
}

// We finished an expression but there was still leftover text after it.
export function parseUnexpectedTrailing(found, line, column) {
  return new QalamError(`Expression ke baad yeh fuzool cheez mili: ${found}.`, {
    hint: 'Shayad koi operator (jaise +) ya comma reh gaya hai, ya do cheezein bina wajah saath likh di hain.',
    line,
    column,
    stage: 'parser',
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
