# Qalam: a programming language with Roman Urdu keywords

## Who I am and how we work
- I'm Ali. This is a solo portfolio project for my A Level college applications in Pakistan.
- **You (Claude) write the code. I review it, run it, and present it.** I will be asked about this project in interviews and vivas, so I must understand the core ideas myself.
- I plan in a separate Claude chat and paste prompts here one at a time. Do only what the current prompt asks, then stop and wait.
- At the end of every prompt:
  1. Explain the core idea of that step in simple English (short, and explain any technical word you use).
  2. Give me 3 quick self-check questions so I can test whether I understood it.
  3. Tell me exactly what to run to see it working.
  4. Commit with a clear message and push to GitHub.
- I'm on **Windows, using VS Code and PowerShell**. Give commands for PowerShell.
- **Everything must be free.** No paid APIs, no services that need a credit card. Hosting is on **Vercel (free)**.
- Write our own implementation. The free online book *Crafting Interpreters* (Part II, the tree-walk interpreter) is a good guide for ideas, but don't copy its code.
- Prefer readable code over clever code. Comments should explain *why*, not *what*.
- I speak Urdu. Show me every new Urdu keyword, message or lesson text so I can check it sounds natural.

## Goal
Qalam is a small but real programming language whose keywords are in Roman Urdu, so Pakistani kids can learn to code in their own language. We build everything from scratch:
1. **Lexer**: turns program text into tokens.
2. **Parser**: turns tokens into a tree of the program's structure (the AST).
3. **Interpreter**: walks the tree and runs it.

Then: error messages in Roman Urdu, a playground website, a drawing pen for kids, lessons for the students I tutor, and testing with real students.

## Starter language design
This is a starting point. The final version goes in SPEC.md (Phase 1), and I may change keywords.

| Qalam | Meaning | Example |
|---|---|---|
| `rakho` | create a variable | `rakho marks = 72` |
| `likho` | print | `likho "Assalam o Alaikum"` |
| `agar` / `warna agar` / `warna` | if / else if / else | `agar marks >= 60 { ... } warna { ... }` |
| `jab tak` | while | `jab tak i <= 5 { ... }` |
| `dohrao ... baar` | repeat N times | `dohrao 3 baar { likho "Pakistan" }` |
| `har ... mein` | for each | `har phal mein phal_list { likho phal }` |
| `kaam` | define a function | `kaam jama(a, b) { wapis a + b }` |
| `wapis` | return | `wapis a + b` |
| `ruko` | break | `ruko` |
| `agla` | continue | `agla` |
| `sach` / `jhoot` | true / false | `rakho pass_hua = sach` |
| `khali` | nothing (null) | `rakho jawab = khali` |
| `aur` / `ya` / `nahi` | and / or / not | `agar umar > 12 aur nahi chutti { ... }` |

Built-in functions: `poocho(sawal)` (ask for input), `lambai(x)` (length), `adad(x)` (convert to a number), `lafz(x)` (convert to text), `koi_bhi(a, b)` (random whole number from a to b), `jodo(list, x)` (add to the end of a list).

Other starter rules:
- Blocks use `{ }`, not indentation (easier to parse, and clearer for beginners).
- One statement per line. `#` starts a comment.
- Value types: numbers, text in "double quotes", `sach`/`jhoot`, `khali`, lists `[1, 2, 3]`.
- Operators: `+ - * / %`, `== != < > <= >=`, `aur ya nahi`, with normal maths precedence.
- Using a variable before `rakho` is an error.
- Files end in `.qalam`.

Example program:
```
kaam salam(naam) {
    likho "Assalam o Alaikum, " + naam
}

rakho marks = 72
agar marks >= 60 {
    likho "Pass"
} warna {
    likho "Fail"
}

rakho i = 1
jab tak i <= 5 {
    likho i
    i = i + 1
}
```

## Planned repo layout
```
qalam-lang/
  CLAUDE.md
  SPEC.md            # the language spec (written in Phase 1)
  README.md
  package.json
  qalam.js           # terminal command: node qalam.js program.qalam
  src/
    tokens.js
    lexer.js
    ast.js
    parser.js
    environment.js   # scopes
    interpreter.js
    builtins.js
    errors.js        # every error message, in Roman Urdu
  examples/          # .qalam example programs (examples/errors/ for error cases)
  tests/             # *.test.js, run with Node's built-in test runner
  web/               # the playground website
```

## Key design rules
- **src/ is plain JavaScript ES modules with no Node-only APIs** (no `fs`, no `process`), so the same code runs in the terminal and in the browser. Only `qalam.js` uses Node APIs.
- The interpreter talks to the outside world through a **host object**: `host.print(text)`, `host.input(question)` (returns a Promise), and later drawing functions. The terminal and the playground each provide their own host.
- **The interpreter is async**, so `poocho` can wait for input in both the terminal and the browser.
- Every token and AST node keeps its **line and column**, so every error can point at the exact spot.
- **All error messages live in src/errors.js**, in Roman Urdu, each with a hint.
- Tests use **Node's built-in test runner** (`node --test`). No test libraries.

## Phases
| Phase | What | Done when |
|---|---|---|
| 0 | Setup | `npm test` passes and the repo is on GitHub |
| 1 | Language design: SPEC.md + 10 example programs | Ali has read and approved SPEC.md |
| 2 | Lexer | tests pass and `--tokens` works |
| 3 | Parser | every example parses, `--ast` works, precedence tests pass |
| 4 | Interpreter: core, functions, lists, built-ins | every example runs and prints the right output |
| 5 | Urdu error messages | every error shows the line, a ^ marker and a hint |
| 6 | Playground website + "See inside" panel + deploy | live on Vercel, never freezes, works on a phone |
| 7 | Qalam graphics (drawing pen) | drawing examples work in the playground |
| 8 | Lessons + testing with real students | students used it and their feedback was acted on |
| 9 | Urdu script mode (stretch) + portfolio README | README shows the live link, results and feedback |

## Known pitfalls (check these first when something is wrong)
- **Two-word keywords** (`jab tak`, `warna agar`): the lexer must join them. Reserve the single words too, so nobody can name a variable `jab`.
- **Precedence and left-to-right order**: `2 + 3 * 4` is 14, and `10 - 3 - 2` must be 5, not 9.
- **`=` vs `==`**: assignment vs comparison. Give a helpful error if someone writes `agar x = 5`.
- **Scope**: a variable made inside `{ }` must not leak outside it. Assigning to a variable that was never made with `rakho` is an error.
- **Infinite loops**: in the browser they freeze the page. Use a Web Worker, a step limit and a Stop button.
- **Deep recursion**: catch it and show a friendly Urdu error instead of crashing.
- **Input**: `poocho` must pause the program, which is why the interpreter is async.
- **Decimals**: `0.1 + 0.2` gives `0.30000000000000004` in JavaScript. Decide in SPEC.md how numbers are printed.
- **Unicode**: Urdu letters must work in names and text. Right-to-left layout only matters in Urdu script mode.

## Viva questions I must be able to answer by the end
- What is a token? What is an AST? Why separate the lexer and the parser?
- How does the parser make `*` happen before `+`? Why is `10 - 3 - 2` equal to 5?
- What is recursive descent parsing?
- What is an environment (scope)? What is a closure?
- What happens inside the interpreter when a function is called? How does recursion work?
- What's the difference between an interpreter and a compiler? Why did you build a tree-walking interpreter?
- How do you stop an infinite loop from freezing the browser?
- How does every error know its line number?
- Why braces instead of indentation?
- How do you know it works? (Tests on every example program, plus real students used it.)
