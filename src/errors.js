// Every Qalam error message lives here, in Roman Urdu, each with a hint
// (ishaara). Keeping them in one file means the whole language speaks to the
// student in one consistent voice, and we can improve the wording in one
// place.
//
// This file uses no Node-only APIs, so it runs in the terminal and in the
// browser alike.

import { COLOUR_NAMES } from './graphics.js';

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

// --- Runtime errors (Phase 4) -----------------------------------------------
// These happen while the program is RUNNING. `found` arguments are a Roman
// Urdu type name the interpreter passes in (e.g. "text", "number", "list").

function runtimeError(message, hint, line, column) {
  return new QalamError(message, { hint, line, column, stage: 'runtime' });
}

export function runtimeUnknownVar(name, line, column) {
  return runtimeError(
    `'${name}' naam ka koi variable nahi hai.`,
    `Kya aap ne ise pehle banaya tha? Nayi variable aise banti hai: rakho ${name} = ...`,
    line, column,
  );
}

export function runtimeAssignUndefined(name, line, column) {
  return runtimeError(
    `'${name}' abhi tak banaya nahi gaya.`,
    `Kya aap ne pehle 'rakho' likha tha? Nayi variable ke liye 'rakho ${name} = ...' likhein; sirf '${name} = ...' purani value badalta hai.`,
    line, column,
  );
}

export function runtimeRedeclare(name, line, column) {
  return runtimeError(
    `'${name}' isi jagah pehle hi bana diya gaya hai.`,
    `Dobaara banane ke bajaye seedha '${name} = ...' likh kar value badlein.`,
    line, column,
  );
}

export function runtimeDivByZero(line, column) {
  return runtimeError(
    'Sifar (0) se taqseem mumkin nahi.',
    'Taqseem (/) ya baaqi (%) karte waqt dayein taraf 0 nahi hona chahiye.',
    line, column,
  );
}

export function runtimeArithNeedsNumbers(op, line, column) {
  return runtimeError(
    `'${op}' ke dono taraf number hone chahiye.`,
    'Maslan 2 + 3. Text ya sach/jhoot ke saath yeh hisaab nahi hota.',
    line, column,
  );
}

export function runtimeNegNeedsNumber(found, line, column) {
  return runtimeError(
    `Negative '-' sirf number ke aage lag sakta hai, magar yahan ${found} hai.`,
    'Jaise: -5 ya -marks.',
    line, column,
  );
}

// The strict text + number rule from SPEC decision 3.
export function runtimePlusTypes(line, column) {
  return runtimeError(
    "'+' sirf do number jama kar sakta hai ya do text jor sakta hai -- text aur number ko aapas mein nahi.",
    'Dono saath dikhana ho to likho ka comma istemaal karein (likho "Marks:", 72), ya lafz()/adad() se type badlein.',
    line, column,
  );
}

export function runtimeNeedBoolean(found, line, column) {
  return runtimeError(
    `Yahan sach ya jhoot (boolean) hona chahiye tha, magar ${found} mila.`,
    'Shart ya aur/ya/nahi ke saath moazna istemaal karein, jaise: marks >= 60.',
    line, column,
  );
}

export function runtimeIndexNotList(found, line, column) {
  return runtimeError(
    `[ ] se cheez sirf list mein se nikaali ja sakti hai, magar yahan ${found} hai.`,
    'Pehle ek list banayein, jaise: rakho phal = ["seb", "aam"], phir phal[0].',
    line, column,
  );
}

export function runtimeIndexNotWhole(found, line, column) {
  return runtimeError(
    `List ka index ek poora number hona chahiye, magar yahan ${found} hai.`,
    'Jaise phal[0], phal[1]. Pehla item [0] hota hai.',
    line, column,
  );
}

export function runtimeIndexRange(indexValue, length, line, column) {
  const detail = length === 0
    ? ', magar list khali hai'
    : `, magar list mein sirf ${length} item hain (0 se ${length - 1} tak)`;
  return runtimeError(
    `List se bahar: index ${indexValue} maanga${detail}.`,
    'Index 0 se shuru hota hai; aakhri item ka index (lambai - 1) hota hai.',
    line, column,
  );
}

export function runtimeRepeatCount(found, line, column) {
  return runtimeError(
    `dohrao ke liye 0 ya us se bara ek poora number chahiye, magar yahan ${found} hai.`,
    'Jaise: dohrao 3 baar { ... }.',
    line, column,
  );
}

export function runtimeStepLimit(line, column) {
  return runtimeError(
    'Program bohot der tak chalta raha -- lagta hai koi loop kabhi khatam nahi hota.',
    'Dekhein ke loop ki shart kisi waqt jhoot bhi hoti hai (jaise counter barhana na bhoolein).',
    line, column,
  );
}

export function runtimeNotCallable(found, line, column) {
  return runtimeError(
    `Yeh ${found} hai, isay bulaya nahi ja sakta.`,
    "Sirf 'kaam' se banaye gaye function ko (...) laga kar bulaya ja sakta hai, jaise jama(2, 3).",
    line, column,
  );
}

export function runtimeArgCount(name, expected, got, line, column) {
  return runtimeError(
    `Function '${name}' ko ${expected} value chahiye the, magar ${got} diye gaye.`,
    'Utni hi values dein jitne function ke parameters hain.',
    line, column,
  );
}

export function runtimeTooDeep(line, column) {
  return runtimeError(
    'Function khud ko bohot dafa bula raha hai -- recursion bohot gehri ho gayi.',
    'Dekhein ke recursion ka koi base case ho jahan function rukta hai, jaise: agar n <= 1 { wapis 1 }',
    line, column,
  );
}

export function runtimeForEachNotList(found, line, column) {
  return runtimeError(
    `'har ... mein' sirf list par chal sakta hai, magar yahan ${found} hai.`,
    'Jaise: har phal mein ["seb", "aam"] { likho phal }',
    line, column,
  );
}

// --- built-in function errors ---

export function runtimeLambaiType(found, line, column) {
  return runtimeError(
    `lambai sirf text ya list ki nikaal sakta hai, magar yahan ${found} hai.`,
    'Jaise: lambai("Ali") ya lambai([1, 2, 3]).',
    line, column,
  );
}

export function runtimeAdadBad(text, line, column) {
  return runtimeError(
    `adad: "${text}" ko number mein nahi badla ja sakta.`,
    'adad sirf us text ko number banata hai jo number jaisa ho, jaise adad("12") ya adad("3.5").',
    line, column,
  );
}

export function runtimeAdadType(found, line, column) {
  return runtimeError(
    `adad sirf text ya number ko number bana sakta hai, magar yahan ${found} hai.`,
    'Jaise: adad("12"). poocho() hamesha text deta hai, isi liye adad(poocho(...)) likhte hain.',
    line, column,
  );
}

export function runtimeKoiBhiType(found, line, column) {
  return runtimeError(
    `koi_bhi sirf poore number leta hai, magar yahan ${found} mila.`,
    'Jaise: koi_bhi(1, 6) -- 1 se 6 ke darmiyan koi poora number.',
    line, column,
  );
}

export function runtimeKoiBhiOrder(a, b, line, column) {
  return runtimeError(
    `koi_bhi(${a}, ${b}): pehla number doosre se bara nahi hona chahiye.`,
    'Chhota number pehle likhein, jaise koi_bhi(1, 6).',
    line, column,
  );
}

export function runtimeJodoType(found, line, column) {
  return runtimeError(
    `jodo ki pehli cheez ek list honi chahiye, magar yahan ${found} hai.`,
    'Jaise: jodo(phal, "aam") -- phal ek list ho.',
    line, column,
  );
}

// --- drawing (graphics) errors ---

// aage / peeche / dayen / bayen all need a number.
export function runtimeDrawNeedsNumber(name, found, line, column) {
  return runtimeError(
    `'${name}' ko ek number chahiye, magar yahan ${found} hai.`,
    `Jaise: ${name}(50).`,
    line, column,
  );
}

export function runtimeRangNeedsText(found, line, column) {
  return runtimeError(
    `rang ko ek rang ka naam (text) chahiye, magar yahan ${found} hai.`,
    'Jaise: rang("laal").',
    line, column,
  );
}

export function runtimeUnknownColour(name, line, column) {
  return runtimeError(
    `'${name}' naam ka koi rang maloom nahi.`,
    `Yeh rang mojood hain: ${COLOUR_NAMES.join(', ')}.`,
    line, column,
  );
}

// --- Showing an error -------------------------------------------------------

// A short Roman Urdu name for each kind (stage) of error.
const STAGE_LABEL = {
  lexer: 'Likhai ka masla', //   problem in how the text is written
  parser: 'Tarteeb ka masla', // problem in the structure / order
  runtime: 'Chalte waqt masla', // problem while the program is running
};

// Build the spaces (keeping any tabs) that sit before the ^ so it lands under
// the right column even when the line starts with tabs.
function caretPad(codeLine, column) {
  let pad = '';
  for (let i = 0; i < column - 1; i++) {
    pad += codeLine[i] === '\t' ? '\t' : ' ';
  }
  return pad;
}

// Turn an error into friendly Roman Urdu text for a screen, showing:
//   - the kind of error and the line number
//   - the line of code, with a ^ under the exact spot
//   - a short hint
// `source` is the whole program text, used to pull out the offending line.
export function formatError(err, source = '') {
  if (!err || !err.isQalamError) {
    // Not one of ours -- show it plainly so real bugs are not hidden.
    return `Andaruni masla: ${err && err.message ? err.message : err}`;
  }

  const label = STAGE_LABEL[err.stage] || 'Masla';
  const where = err.line != null ? ` (line ${err.line})` : '';
  const out = [`${label}${where}: ${err.message}`];

  // The line of code with a caret under the column.
  if (err.line != null && source) {
    const codeLine = source.split(/\r?\n/)[err.line - 1];
    if (codeLine !== undefined) {
      const num = String(err.line);
      const gutter = ' '.repeat(num.length);
      out.push('');
      out.push(`  ${num} | ${codeLine}`);
      if (err.column != null) {
        out.push(`  ${gutter} | ${caretPad(codeLine, err.column)}^`);
      }
    }
  }

  if (err.hint) {
    out.push('');
    out.push(`Ishaara: ${err.hint}`);
  }
  return out.join('\n');
}
