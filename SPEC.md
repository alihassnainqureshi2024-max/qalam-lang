# Qalam Language Specification (v1)

Qalam is a small programming language whose keywords are in **Roman Urdu**.
This document is the agreed design. The lexer, parser and interpreter are
built to match it exactly. If we change the design later, we change it here
first.

Files end in `.qalam`. Programs are plain UTF-8 text, so Urdu letters work in
text and in names.

---

## 1. Keywords

Every keyword, its English meaning, and a one-line example.

| Qalam | Meaning | Example |
|---|---|---|
| `rakho` | make a new variable | `rakho marks = 72` |
| `likho` | print a line | `likho "Assalam o Alaikum"` |
| `agar` | if | `agar marks >= 60 { likho "Pass" }` |
| `warna agar` | else if | `warna agar marks >= 40 { likho "Border" }` |
| `warna` | else | `warna { likho "Fail" }` |
| `jab tak` | while | `jab tak i <= 5 { i = i + 1 }` |
| `dohrao ... baar` | repeat N times | `dohrao 3 baar { likho "Pakistan" }` |
| `har ... mein` | for each item in a list | `har phal mein phal_list { likho phal }` |
| `kaam` | define a function | `kaam jama(a, b) { wapis a + b }` |
| `wapis` | return a value from a function | `wapis a + b` |
| `ruko` | break out of a loop | `ruko` |
| `agla` | skip to the next turn of a loop | `agla` |
| `sach` | true | `rakho pass_hua = sach` |
| `jhoot` | false | `rakho pass_hua = jhoot` |
| `khali` | nothing (null) | `rakho jawab = khali` |
| `aur` | and | `agar umar > 12 aur chutti { ... }` |
| `ya` | or | `agar barish ya thand { ... }` |
| `nahi` | not | `agar nahi chutti { ... }` |

**Reserved words.** All of the single words above are reserved, *including*
`jab`, `tak`, `baar`, `har`, `mein`. You cannot use any of them as a variable
or function name, even the halves of the two-word keywords. This keeps the
lexer simple and avoids confusing programs.

---

## 2. Value types

Qalam has five kinds of value.

| Type | Examples | Notes |
|---|---|---|
| **Number** (`adad`) | `72`, `3.5`, `-4`, `0.1` | One kind of number (a decimal). No separate integer type. |
| **Text** (`lafz`) | `"Assalam o Alaikum"`, `"Ali"` | Always in double quotes. |
| **Boolean** | `sach`, `jhoot` | The result of comparisons and logic. |
| **Khali** | `khali` | "Nothing". A function with no `wapis` returns `khali`. |
| **List** (`fehrist`) | `[1, 2, 3]`, `["seb", "aam"]`, `[]` | Ordered. May mix types. 0-based. |

**Text escapes:** inside `"..."` you may write `\n` (new line), `\t` (tab),
`\"` (a double quote), and `\\` (a backslash).

**Lists are references.** A list is one object that a name points at. If
`rakho b = a` and both are lists, `a` and `b` are the *same* list, so changing
one changes the other. `jodo` (below) changes a list in place. (This is worth
understanding for the viva: why `a` changed when I only touched `b`.)

---

## 3. How values are printed

`likho` prints each value like this:

- **Number:** tidy, with no floating-point noise. Whole numbers print with no
  dot (`5`, not `5.0`). Other numbers are rounded to 12 significant digits and
  trailing zeros are dropped, so `0.1 + 0.2` prints `0.3`, and `1 / 3` prints
  `0.333333333333`.
- **Text:** the characters only, with no surrounding quotes.
- **Boolean:** `sach` or `jhoot`.
- **Khali:** `khali`.
- **List:** like its source code, e.g. `[1, 2, 3]` or `["seb", "aam"]`. Text
  items inside a list *are* shown with quotes, so you can see their type.

`likho` joins its comma-separated values with a **single space** and then
prints one new line. So `likho "Marks:", 72` prints `Marks: 72`.

---

## 4. Operators

From **lowest** precedence (binds loosest, done last) to **highest** (binds
tightest, done first):

| Level | Operators | Meaning | Works on |
|---|---|---|---|
| 1 (lowest) | `ya` | or | booleans |
| 2 | `aur` | and | booleans |
| 3 | `nahi` | not (prefix) | booleans |
| 4 | `==` `!=` | equal / not equal | any two values |
| 5 | `<` `>` `<=` `>=` | less / greater | numbers only |
| 6 | `+` `-` | add / subtract | numbers (also `+` on text + text) |
| 7 | `*` `/` `%` | times / divide / remainder | numbers |
| 8 | `-` | negative (prefix) | numbers |
| 9 (highest) | `f(...)`  `x[...]` | call / index | functions / lists |

**Left to right.** Operators on the same level run left to right, so
`10 - 3 - 2` is `(10 - 3) - 2 = 5`, not `9`, and `2 + 3 * 4` is `2 + (3 * 4) = 14`
because `*` is a higher level than `+`.

**Logic:**
- `aur` and `ya` **short-circuit**: `jhoot aur x` does not look at `x`, and
  `sach ya x` does not look at `x`.
- `aur`, `ya`, `nahi` require booleans. `nahi` binds looser than comparison,
  so `nahi a == b` means `nahi (a == b)`.

**Equality (`==` / `!=`):** works on any two values. Two values of different
types are simply **not equal** (so `72 == "72"` is `jhoot`, not an error).
Numbers, text, booleans and `khali` compare by value; lists compare item by
item.

**Comparisons (`<` `>` `<=` `>=`):** numbers only. Comparing text or other
types with these is an error with a hint.

**Maths:** `+ - * /` and `%` (remainder) work on numbers. `/` is real
division, so `7 / 2` is `3.5`. Dividing by zero (`/` or `%`) is an error.

**`+` with text:** `+` joins text + text (`"Assalam " + "Alaikum"`). Mixing
text and a number with `+` is an **error** — see §7.

---

## 5. Grammar (EBNF)

Notation: `{ x }` means "zero or more x" and shows left-to-right order.
`[ x ]` means "optional". `|` means "or". A `NEWLINE` ends a statement; blank
lines and comments (`#` to end of line) are ignored.

### Statements

```ebnf
program     = { statement } ;

statement   = varDecl | assignment | print | if | while
            | repeat | forEach | funcDecl | return
            | "ruko" | "agla" | exprStmt ;

varDecl     = "rakho" IDENT "=" expression ;
assignment  = target "=" expression ;
target      = IDENT | IDENT "[" expression "]" ;

print       = "likho" [ expression { "," expression } ] ;

if          = "agar" expression block
              { "warna" "agar" expression block }
              [ "warna" block ] ;

while       = "jab" "tak" expression block ;
repeat      = "dohrao" expression "baar" block ;
forEach     = "har" IDENT "mein" expression block ;

funcDecl    = "kaam" IDENT "(" [ params ] ")" block ;
params      = IDENT { "," IDENT } ;

return      = "wapis" [ expression ] ;

exprStmt    = expression ;              (* usually a function call *)

block       = "{" { statement } "}" ;
```

### Expressions (lowest to highest precedence)

```ebnf
expression  = logic_or ;
logic_or    = logic_and { "ya"  logic_and } ;
logic_and   = logic_not { "aur" logic_not } ;
logic_not   = "nahi" logic_not | equality ;
equality    = comparison { ( "==" | "!=" ) comparison } ;
comparison  = term       { ( "<" | ">" | "<=" | ">=" ) term } ;
term        = factor     { ( "+" | "-" ) factor } ;
factor      = unary      { ( "*" | "/" | "%" ) unary } ;
unary       = "-" unary | postfix ;
postfix     = primary { "(" [ arguments ] ")" | "[" expression "]" } ;
primary     = NUMBER | STRING | "sach" | "jhoot" | "khali"
            | IDENT | "(" expression ")" | list ;

list        = "[" [ expression { "," expression } ] "]" ;
arguments   = expression { "," expression } ;
```

### Tokens

```ebnf
NUMBER  = digit { digit } [ "." digit { digit } ] ;
STRING  = '"' { any char except unescaped " } '"' ;
IDENT   = letter { letter | digit | "_" } ;   (* letter includes Urdu letters; not a reserved word *)
```

---

## 6. Rules for names, scope and blocks

- **`rakho` makes a new variable** in the current scope. Using `rakho` with a
  name that already exists *in the same scope* is an error.
- **Assignment (`x = ...`)** changes an existing variable. Assigning to a name
  that was never made with `rakho` is an error (with a hint to use `rakho`).
- **Blocks `{ }` make a new scope.** A variable made inside a block disappears
  when the block ends and cannot be used outside it. A `rakho` inside a block
  may reuse an outer name; the inner one hides the outer one until the block
  ends.
- **Use before `rakho` is an error.** Reading a name that was never made is an
  error (with a hint).

## 7. Functions

- `kaam` defines a function. Calling it runs its block in a fresh scope with
  the arguments bound to the parameters.
- `wapis expr` ends the function and gives back `expr`. `wapis` with nothing,
  or reaching the end of the function, gives back `khali`.
- Functions are **values**: you can store one in a variable and pass it
  around. A function remembers the scope it was defined in (a **closure**), so
  an inner function can use variables from the function around it.
- Calling with the wrong number of arguments is an error.
- Recursion (a function calling itself) is allowed. Going too deep (e.g. a
  missing base case) is caught and reported as a friendly error instead of
  crashing.

## 8. Loops

- `jab tak cond { }` runs the block again and again while `cond` is `sach`.
- `dohrao N baar { }` runs the block `N` times. `N` is worked out once, and
  must be a whole number that is zero or more.
- `har x mein list { }` runs the block once for each item of `list`, putting
  the item in a fresh variable `x` each turn.
- `ruko` leaves the nearest loop. `agla` skips to that loop's next turn. Using
  either outside a loop is an error.

## 9. Built-in functions

| Function | What it does | Example | Prints / returns |
|---|---|---|---|
| `poocho(sawal)` | Print `sawal`, read one line the user types, return it as **text**. | `rakho naam = poocho("Naam? ")` | returns e.g. `"Ali"` |
| `lambai(x)` | Length of a text or a list. | `lambai("Ali")` | `3` |
| `adad(x)` | Turn text into a number. Error if it is not a valid number. | `adad("12") + 1` | `13` |
| `lafz(x)` | Turn any value into text (its printed form). | `lafz(72) + " marks"` | `"72 marks"` |
| `koi_bhi(a, b)` | A random whole number from `a` to `b`, both ends included. | `koi_bhi(1, 6)` | e.g. `4` |
| `jodo(list, x)` | Add `x` to the end of `list` (changes the list) and return the list. | `jodo(phal, "aam")` | the longer list |

`poocho` always returns text, so wrap it in `adad(...)` when you want a number:
`rakho umar = adad(poocho("Umar? "))`.

---

## 10. Design decisions (and why)

1. **Braces `{ }`, not indentation.** Easy and unambiguous to parse, and a
   clear visual "this belongs together" for a beginner. No invisible-space
   bugs.

2. **One statement per line.** No semicolons to forget. A new line means a new
   statement. (Braces and keywords can share a line, e.g. `} warna {`.)

3. **`+` is strict about text and numbers.** `"Marks: " + 72` is an **error**,
   because mixing often hides a real mistake (`1 + "2"` — did you mean 3 or
   "12"?). To print a label with a value, use `likho`'s comma:
   `likho "Marks:", 72`. The error hint says: *"Use a comma in likho, ya phir
   lafz()/adad() se type badlo."* When the text came from `poocho`, the hint
   suggests `adad()`.

4. **Using a variable before `rakho` is an error.** It is almost always a typo
   or a forgotten `rakho`. Failing loudly, with the line and a hint, teaches
   the habit of declaring variables.

5. **`=` is assignment, `==` is comparison.** Writing `agar x = 5` (one `=`) is
   a common beginner slip, so it is an error with a hint: *"Shart mein
   moazna ke liye `==` likho, `=` nahi."* ("In a condition use `==` to compare,
   not `=`.")

6. **Numbers print trimmed.** Computers store decimals with tiny errors
   (`0.1 + 0.2` is really `0.30000000000000004`). Showing that to a child is
   confusing, so we round to 12 significant digits for display. The maths is
   unchanged; only the printing is tidied.

7. **Conditions must be `sach`/`jhoot`.** `agar 5 { }` is an error. Requiring a
   real true/false keeps programs clear and lets us catch the `=`-instead-of-
   `==` slip, since an assignment there would not produce a boolean.

8. **Lists are 0-based (`list[0]` is the first item).** It matches almost every
   real language, so what students learn here carries over, and it keeps the
   index and the length easy to reason about together.

9. **`/` is real division; dividing by zero is an error.** `7 / 2` is `3.5`,
   which is what a calculator shows. Dividing by zero has no answer, so it
   stops with a clear message instead of giving `Infinity`.

10. **Lists are references and `jodo` changes them in place.** This is how most
    languages work, and it avoids silently copying a big list on every change.
    The surprise it can cause (two names, one list) is called out in §2.

---

## 11. Example program

```qalam
kaam salam(naam) {
    likho "Assalam o Alaikum,", naam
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

See the `examples/` folder for ten complete programs, from hello world to
recursion and lists. Error-case programs will live in `examples/errors/` from
Phase 5, when Urdu error messages are built.
