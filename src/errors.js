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

// A small helper to keep the parser-error factories short.
function parseError(message, hint, line, column) {
  return new QalamError(message, { hint, line, column, stage: 'parser' });
}

// --- Statement parse errors (step 2) ----------------------------------------

export function parseExpectLBrace(found, line, column) {
  return parseError(
    `Yahan '{' chahiye tha (block shuru karne ke liye), magar ${found} mila.`,
    'Shart ya naam ke baad { lagayein, jaise: agar marks >= 60 { ... }',
    line, column,
  );
}

export function parseExpectRBrace(found, line, column) {
  return parseError(
    `Block band nahi hua -- '}' ki zaroorat thi, magar ${found} mila.`,
    'Har { ke saath ek } hona chahiye.',
    line, column,
  );
}

export function parseExpectStatementEnd(found, line, column) {
  return parseError(
    `Ek line par ek hi hukm (statement) likhein. ${found} se pehle nayi line chahiye thi.`,
    'Har hukm ko apni alag line par likhein.',
    line, column,
  );
}

export function parseExpectVarName(found, line, column) {
  return parseError(
    `rakho ke baad ek naam (variable) chahiye tha, magar ${found} mila.`,
    'Jaise: rakho marks = 72',
    line, column,
  );
}

export function parseExpectRakhoEqual(found, line, column) {
  return parseError(
    `Naam ke baad '=' chahiye tha, magar ${found} mila.`,
    'rakho ke saath pehli dafa value dena zaroori hai, jaise: rakho marks = 72',
    line, column,
  );
}

// The classic mix-up: `agar x = 5` instead of `agar x == 5`.
export function parseEqualInCondition(line, column) {
  return parseError(
    "Shart (condition) mein ek '=' mila. Barabari check karne ke liye '==' likhein.",
    "'=' value rakhne ke liye hai; moazna (comparison) ke liye '==' istemaal karein, jaise: agar x == 5 { ... }",
    line, column,
  );
}

export function parseExpectBaar(found, line, column) {
  return parseError(
    `dohrao ke number ke baad 'baar' chahiye tha, magar ${found} mila.`,
    'Jaise: dohrao 3 baar { ... }',
    line, column,
  );
}

export function parseExpectLoopVar(found, line, column) {
  return parseError(
    `har ke baad ek naam chahiye tha, magar ${found} mila.`,
    'Jaise: har phal mein phal_list { ... }',
    line, column,
  );
}

export function parseExpectMein(found, line, column) {
  return parseError(
    `Loop ke naam ke baad 'mein' chahiye tha, magar ${found} mila.`,
    'Jaise: har phal mein phal_list { ... }',
    line, column,
  );
}

export function parseExpectFuncName(found, line, column) {
  return parseError(
    `kaam ke baad function ka naam chahiye tha, magar ${found} mila.`,
    'Jaise: kaam jama(a, b) { ... }',
    line, column,
  );
}

export function parseExpectFuncParen(found, line, column) {
  return parseError(
    `Function ke naam ke baad '(' chahiye tha, magar ${found} mila.`,
    'Jaise: kaam jama(a, b) { ... }',
    line, column,
  );
}

export function parseExpectParamName(found, line, column) {
  return parseError(
    `Yahan parameter ka naam chahiye tha, magar ${found} mila.`,
    'Parameters ko comma se alag karein, jaise: kaam jama(a, b) { ... }',
    line, column,
  );
}

export function parseBadAssignTarget(line, column) {
  return parseError(
    "'=' se sirf kisi variable ya list-khaane ko value di ja sakti hai.",
    'Baayein taraf ek naam hona chahiye, jaise: x = 5 ya phal[0] = 5',
    line, column,
  );
}

export function parseReturnOutsideFunction(line, column) {
  return parseError(
    "'wapis' sirf kisi kaam (function) ke andar chal sakta hai.",
    "wapis ko kisi 'kaam naam(...) { ... }' block ke andar likhein.",
    line, column,
  );
}

export function parseBreakOutsideLoop(line, column) {
  return parseError(
    "'ruko' sirf loop ke andar chal sakta hai.",
    "ruko sirf 'jab tak', 'dohrao' ya 'har ... mein' loop ke andar istemaal karein.",
    line, column,
  );
}

export function parseContinueOutsideLoop(line, column) {
  return parseError(
    "'agla' sirf loop ke andar chal sakta hai.",
    "agla sirf 'jab tak', 'dohrao' ya 'har ... mein' loop ke andar istemaal karein.",
    line, column,
  );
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
