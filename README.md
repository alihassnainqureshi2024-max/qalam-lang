# Qalam قلم

**A small programming language whose keywords are in Roman Urdu (and Urdu script), so Pakistani kids can learn to code in their own language.**

🔗 **Live playground: [qalam-lang.vercel.app](https://qalam-lang.vercel.app)** — write and run Qalam in your browser, no install needed.

Qalam is built from scratch in plain JavaScript — a **lexer**, a **parser**, and a **tree-walking interpreter** — with error messages in Roman Urdu, an animated drawing pen, interactive lessons, and a playground that shows you what's happening *inside* the language as it reads your code.

```qalam
kaam salam(naam) {
    likho "Assalam o Alaikum,", naam
}

rakho marks = 72
agar marks >= 60 {
    salam("Qalam")      # Pass
} warna {
    likho "Dobara koshish karo"
}
```

> The same program in **Urdu script** (both run identically):
> ```qalam
> رکھو نمبر = 72
> اگر نمبر >= 60 {
>     لکھو "پاس"
> } ورنہ {
>     لکھو "فیل"
> }
> ```

---

## Why I built it

I'm Ali, an A Level student in Pakistan, and I tutor younger school students. Almost every programming language expects you to already think in English — `if`, `while`, `print`, `return`. For a kid who is still learning English, that's two hard things at once: the *idea* of code **and** a foreign language to express it in.

So I built a language that speaks the way my students already do. In Qalam, `agar` means *if*, `jab tak` means *while*, `likho` means *print*. When something goes wrong, the error talks back in Roman Urdu and points at the exact spot. The goal is simple: let a child in Pakistan write their first program in a language that feels like home — and, while doing it, actually understand how a programming language works underneath.

I wanted to build the whole thing **from scratch** rather than wrap an existing language, because the point was to understand — and be able to explain — every piece: how text becomes tokens, how tokens become a tree, and how walking that tree runs a program.

---

## Screenshots

> _Add your own screenshots/GIF to the `docs/` folder (see **[Adding screenshots](#adding-screenshots)** below) — or just open the [live playground](https://qalam-lang.vercel.app)._

![The Qalam playground: editor, output and drawing canvas](docs/playground.png)

![The drawing pen drawing a shape](docs/drawing.gif)

---

## What it can do

- **Roman Urdu keywords** — `rakho`, `likho`, `agar` / `warna`, `jab tak`, `dohrao`, `har … mein`, `kaam` / `wapis`, and more.
- **Urdu script mode** — every keyword also works in Urdu script (`اگر`, `لکھو`, `کام` …), and the playground has a toggle that flips the editor to right-to-left in a Nastaliq font.
- **Helpful Urdu errors** — each error names the problem, shows the line with a `^` under the exact spot, and gives a hint (`Ishaara: …`).
- **A drawing pen (turtle graphics)** — `aage`, `dayen`, `rang("laal")` … and the playground *animates* the pen so kids watch their picture being drawn.
- **"See inside" panel** — a Tokens tab and a real tree diagram of the AST; click any box and it highlights that part of your code.
- **Interactive lessons** — 8 short lessons that run your code and check your answer, with progress saved in the browser.
- **Runs anywhere, never freezes** — programs run in a Web Worker with a step limit and a Stop button, so an endless loop can't hang the page.
- **Over 190 automated tests** — every example program, every error message, and every feature.

---

## How it works

Running a Qalam program happens in three stages. Each stage hands clean data to the next:

![Qalam pipeline: program → lexer → tokens → parser → tree → interpreter → output](docs/pipeline.svg)

1. **Lexer** — reads the raw text one character at a time and breaks it into **tokens**: the smallest meaningful pieces (a keyword, a name, a number, a bracket). `rakho marks = 72` becomes five tokens.
2. **Parser** — arranges those tokens into a **tree** (an *Abstract Syntax Tree*) that shows what belongs inside what. This is where `2 + 3 * 4` becomes a tree with `*` *below* `+`, which is exactly what makes multiplication happen first.
3. **Interpreter** — *walks* that tree and does what each node says: store a variable, run a loop, call a function. There's no compiling to machine code — it just visits each node and acts. This style is called a **tree-walking interpreter**.

A couple of design choices I'm proud of:

- **The same code runs in the terminal and the browser.** Everything in `src/` is plain JavaScript with no Node-only features. The interpreter talks to the outside world through a small **host object** (`print`, `input`, `draw`), so the terminal and the website each plug in their own — the language core never knows the difference.
- **Keywords are just spellings.** Because the parser and interpreter only ever see *tokens*, adding Urdu script meant teaching the lexer one more spelling per token (`اگر` and `agar` → the same IF token). Nothing else had to change — which is why a program can even mix both scripts.

---

## Tested with students

I tested Qalam with the school students I tutor and recorded what happened in **[FEEDBACK.md](FEEDBACK.md)** (kept anonymous — Student 1, Student 2…). After each session I asked six short questions: what was easiest, what was confusing, and which error messages didn't make sense.

> _Add 2–3 real quotes from your sessions here, e.g.:_
> _"…"_ — Student 1
> _"…"_ — Student 2
>
> _…and a line on what you changed in response (from the "Top problems to fix" section of FEEDBACK.md)._

Testing with real beginners is the point of the project — the feedback drives what I fix next.

---

## Run it locally

Requires [Node.js](https://nodejs.org/) (v20 or newer). On Windows / PowerShell:

```powershell
git clone https://github.com/alihassnainqureshi2024-max/qalam-lang.git
cd qalam-lang

npm test                                         # run all the tests
node qalam.js examples\01_salam.qalam            # run a program
node qalam.js --tokens examples\01_salam.qalam   # show a program's tokens
node qalam.js --ast examples\03_agar.qalam       # show a program's tree
npm run serve                                    # open the playground
```

After `npm run serve`, open <http://localhost:8000/web/>. The playground runs Qalam in the browser using the **exact same `src/` modules** as the terminal.

### Project layout

```
qalam-lang/
  src/            # the language: lexer, parser, interpreter, errors (plain JS, no Node APIs)
  qalam.js        # the terminal command: node qalam.js program.qalam
  examples/       # example programs (examples/errors/ for error cases)
  tests/          # 190+ tests, run with Node's built-in test runner
  web/            # the playground, lessons and printable guide
  SPEC.md         # the language specification
```

---

## What I learned

- **How a programming language actually works.** Before this I used `print` and `if` without knowing what happens underneath. Now I can explain the whole path from text to output: tokens, a syntax tree, and walking that tree.
- **Why precedence is a *shape*, not a rule.** Making `2 + 3 * 4 = 14` isn't a special case — it falls out naturally from the order the parser builds the tree. And getting `10 - 3 - 2 = 5` (not 9) taught me about left-to-right associativity.
- **Designing for the user, not the computer.** Every error message is written for a nervous beginner: say what's wrong, point at it, and suggest a fix. That turned out to be as much work — and as important — as the interpreter itself.
- **Making async and the browser behave.** The interpreter is asynchronous so input can pause a program, and the playground runs it in a Web Worker so an infinite loop never freezes the page. Coordinating the worker, the animation and the Stop button was tricky and I learned a lot from the bugs.
- **One idea, one place.** Keeping all keyword spellings and all error messages in a single source made adding Urdu script and tweaking wording easy — and taught me why that discipline matters.

---

## What's next

- **Urdu built-in function names** (so `poocho`, `aage`, `rang` can be written in Urdu too, not just the keywords).
- **Urdu numerals** (۰۱۲۳…) in programs.
- **Save & share** programs from the playground by link.
- **More lessons**, and turning student feedback into fixes.
- **A few more drawing commands** (jump to a point, draw a circle) for the kids who love the pen.

---

## Credits

Built by **Ali Husnain** as a solo A Level portfolio project. Implemented from scratch; I used the free book *Crafting Interpreters* as a guide for ideas, not code.

Licensed under the **MIT License**.

<a name="adding-screenshots"></a>
<details>
<summary><b>Adding screenshots</b></summary>

Put image files in the `docs/` folder with these names so they appear above:

- `docs/playground.png` — the playground with the editor, output and drawing canvas.
- `docs/drawing.gif` — a short GIF of the pen drawing a shape (run an `✏️` example).
- `docs/lessons.png` — (optional) the Sabaq lessons page.

On Windows, press **Win + Shift + S** for a screenshot, or use the free **ScreenToGif** to record a short GIF. Keep images under ~2 MB so the page loads fast.

</details>
