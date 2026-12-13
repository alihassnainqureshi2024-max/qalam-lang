import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { run } from '../src/interpreter.js';
import { QalamError, formatError } from '../src/errors.js';

// One row per error-example program in examples/errors/. `re` matches a
// distinctive piece of that error's message. `options` tune the limits for
// the two programs that would otherwise loop/recurse a long time.
const CASES = [
  // lexer
  { file: 'lexer_unknown_char.qalam', stage: 'lexer', re: /samajh nahi aaya/ },
  { file: 'lexer_unterminated_text.qalam', stage: 'lexer', re: /aakhir mein/ },
  { file: 'lexer_bad_escape.qalam', stage: 'lexer', re: /ghalat escape/ },

  // parser
  { file: 'parser_missing_value.qalam', stage: 'parser', re: /value .* honi chahiye/ },
  { file: 'parser_missing_rparen.qalam', stage: 'parser', re: /Bracket band nahi hua/ },
  { file: 'parser_missing_rbracket.qalam', stage: 'parser', re: /List band nahi hui/ },
  { file: 'parser_missing_lbrace.qalam', stage: 'parser', re: /'\{' chahiye/ },
  { file: 'parser_missing_rbrace.qalam', stage: 'parser', re: /'\}' ki zaroorat/ },
  { file: 'parser_two_statements.qalam', stage: 'parser', re: /ek hi hukm/ },
  { file: 'parser_rakho_no_name.qalam', stage: 'parser', re: /rakho ke baad ek naam/ },
  { file: 'parser_rakho_no_equal.qalam', stage: 'parser', re: /Naam ke baad '='/ },
  { file: 'parser_equal_in_condition.qalam', stage: 'parser', re: /'=='/ },
  { file: 'parser_dohrao_no_baar.qalam', stage: 'parser', re: /'baar' chahiye/ },
  { file: 'parser_har_no_loopvar.qalam', stage: 'parser', re: /har ke baad ek naam/ },
  { file: 'parser_har_no_mein.qalam', stage: 'parser', re: /'mein' chahiye/ },
  { file: 'parser_kaam_no_name.qalam', stage: 'parser', re: /function ka naam chahiye/ },
  { file: 'parser_kaam_no_paren.qalam', stage: 'parser', re: /'\(' chahiye/ },
  { file: 'parser_param_name.qalam', stage: 'parser', re: /parameter ka naam chahiye/ },
  { file: 'parser_bad_assign.qalam', stage: 'parser', re: /variable ya list-khaane/ },
  { file: 'parser_wapis_outside.qalam', stage: 'parser', re: /sirf kisi kaam/ },
  { file: 'parser_ruko_outside.qalam', stage: 'parser', re: /ruko.*loop ke andar/ },
  { file: 'parser_agla_outside.qalam', stage: 'parser', re: /agla.*loop ke andar/ },

  // runtime
  { file: 'runtime_unknown_var.qalam', stage: 'runtime', re: /koi variable nahi hai/ },
  { file: 'runtime_assign_undefined.qalam', stage: 'runtime', re: /banaya nahi gaya/ },
  { file: 'runtime_redeclare.qalam', stage: 'runtime', re: /pehle hi bana diya/ },
  { file: 'runtime_div_zero.qalam', stage: 'runtime', re: /Sifar .* taqseem/ },
  { file: 'runtime_arith_types.qalam', stage: 'runtime', re: /number hone chahiye/ },
  { file: 'runtime_neg_type.qalam', stage: 'runtime', re: /Negative/ },
  { file: 'runtime_plus_types.qalam', stage: 'runtime', re: /text aur number/ },
  { file: 'runtime_need_boolean.qalam', stage: 'runtime', re: /sach ya jhoot/ },
  { file: 'runtime_index_not_list.qalam', stage: 'runtime', re: /sirf list mein se/ },
  { file: 'runtime_index_not_whole.qalam', stage: 'runtime', re: /poora number hona chahiye/ },
  { file: 'runtime_index_range.qalam', stage: 'runtime', re: /List se bahar/ },
  { file: 'runtime_repeat_count.qalam', stage: 'runtime', re: /poora number chahiye/ },
  { file: 'runtime_step_limit.qalam', stage: 'runtime', re: /khatam nahi hota/, options: { stepLimit: 500 } },
  { file: 'runtime_foreach_not_list.qalam', stage: 'runtime', re: /sirf list par chal/ },
  { file: 'runtime_lambai_type.qalam', stage: 'runtime', re: /lambai sirf text ya list/ },
  { file: 'runtime_adad_bad.qalam', stage: 'runtime', re: /number mein nahi badla/ },
  { file: 'runtime_adad_type.qalam', stage: 'runtime', re: /adad sirf text ya number/ },
  { file: 'runtime_koi_bhi_type.qalam', stage: 'runtime', re: /poore number/ },
  { file: 'runtime_koi_bhi_order.qalam', stage: 'runtime', re: /doosre se bara/ },
  { file: 'runtime_jodo_type.qalam', stage: 'runtime', re: /pehli cheez ek list/ },
  { file: 'runtime_not_callable.qalam', stage: 'runtime', re: /bulaya nahi ja sakta/ },
  { file: 'runtime_arg_count.qalam', stage: 'runtime', re: /value chahiye the/ },
  { file: 'runtime_too_deep.qalam', stage: 'runtime', re: /recursion bohot gehri/, options: { callDepthLimit: 100 } },
];

const noHost = { print: () => {}, input: async () => '' };

for (const c of CASES) {
  test(`error example ${c.file} is reported well`, async () => {
    const src = await readFile(new URL(`../examples/errors/${c.file}`, import.meta.url), 'utf8');

    let caught = null;
    await assert.rejects(
      () => run(src, noHost, c.options || {}),
      (err) => {
        caught = err;
        assert.ok(err instanceof QalamError, `${c.file}: should be a QalamError`);
        assert.equal(err.stage, c.stage, `${c.file}: wrong stage`);
        assert.match(err.message, c.re, `${c.file}: message did not match`);
        assert.ok(err.line != null, `${c.file}: error has no line`);
        assert.ok(err.column != null, `${c.file}: error has no column`);
        return true;
      },
    );

    // The pretty output shows the kind+line, the code line, a caret, and a hint.
    const text = formatError(caught, src);
    assert.match(text, /line \d+/, `${c.file}: no line number in output`);
    assert.match(text, /\^/, `${c.file}: no caret in output`);
    assert.match(text, /Ishaara:/, `${c.file}: no hint in output`);

    // The caret must sit under the reported column on the shown code line.
    const lines = text.split('\n');
    const codeIndex = lines.findIndex((l) => l.startsWith(`  ${caught.line} |`));
    assert.ok(codeIndex >= 0, `${c.file}: code line not shown`);
    const caretLine = lines[codeIndex + 1];
    // Everything after "| " on the caret line, up to the ^, is the indent.
    const caretCol = caretLine.indexOf('^') - caretLine.indexOf('| ') - 2 + 1;
    assert.equal(caretCol, caught.column, `${c.file}: caret is under the wrong column`);
  });
}
