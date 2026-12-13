# Qalam قلم

Qalam is a small programming language whose keywords are written in **Roman Urdu**,
so Pakistani kids can learn to code in their own language.

It is built from scratch in JavaScript: a lexer, a parser, and a tree-walking
interpreter, with error messages in Roman Urdu and a playground website.

```
rakho marks = 72
agar marks >= 60 {
    likho "Pass"
} warna {
    likho "Fail"
}
```

## Status

Early development. See [CLAUDE.md](CLAUDE.md) for the plan and phases.

| Phase | What |
|---|---|
| 0 | Setup ✅ |
| 1 | Language design (SPEC.md) ✅ |
| 2 | Lexer ✅ |
| 3 | Parser ✅ |
| 4 | Interpreter ✅ (all 10 examples run) |
| 5 | Urdu error messages ✅ |
| 6 | Playground website (runs locally ✅; deploy next) |
| 7 | Drawing (graphics) |
| 8 | Lessons + testing with students |
| 9 | Urdu script mode + portfolio README |

## Running

Requires [Node.js](https://nodejs.org/) (v20 or newer).

```powershell
npm test                                    # run the tests
node qalam.js examples\04_jab_tak.qalam          # run a program
node qalam.js --tokens examples\01_salam.qalam   # show a program's tokens
node qalam.js --ast examples\03_agar.qalam       # show a program's tree
npm run serve                               # open the playground in a browser
```

The playground (in `web/`) runs Qalam programs in the browser using the very
same `src/` modules as the terminal. Start it with `npm run serve`, then open
<http://localhost:8000/web/>.

All ten example programs run and print what their comments promise. Programs
that use `poocho` (like `examples\09_poocho.qalam`) wait for you to type an
answer.

## License

MIT
