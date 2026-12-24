"""Visual Lab builder. Runs every lesson program for real, records each step and writes one JSON file per lesson.

Source format (tools/lab/src/*.txt), one block per lesson:
  @81                      number from frontend/lib/labconcepts.ts
  ? what the problem asks
  * the key idea
  ! time | space           (optional)
  - names to hide          (optional)
  <python code>            a trailing "# text" is the narration for that line. {expr} is filled in from the live
                           variables. On an if/while line "yes text || no text" picks by the real outcome.
  + head tail              optional: draw these attributes of self as list nodes
  < name | value           optional: what goes in, when it can't be read from the call
  <= text                  optional: what comes out
  > call                   optional: call to trace. Without it the whole script is traced.
  = value                  expected result of the call, or (for scripts) an expression that must be true.
Imports and the Node / TreeNode classes a program needs are written above it, so the code shown is complete.
Blocks that start with "@= slug | title | category" are extra lessons outside the numbered list.
Other languages: start code with %js, %cpp, %rust or %ts and script the steps with
  ~ line | var=value; var=value | text
JavaScript and C++ sources are also executed / compiled and "= text" must equal what they print.
"""
import ast, json, os, random, re, subprocess, sys, tempfile, collections, io, contextlib, types

HERE = os.path.dirname(os.path.abspath(__file__))
FRONT = os.path.join(HERE, "..", "..", "frontend")
OUT = os.path.join(FRONT, "data", "lab")
MAXF = 90


def concepts():
    src = open(os.path.join(FRONT, "lib", "labconcepts.ts"), encoding="utf8").read()
    out, n = {}, 1
    for cat, titles in re.findall(r'^\s+"([^"]+)": "([^"]*)"', src, re.M):
        for t in titles.split("|"):
            out[n] = (t, cat); n += 1
    return out


def slugify(t):
    t = t.replace("C++", "cpp").replace("B+", "B plus").replace("===", "strict").replace("==", "loose").replace("k-", "k ")
    return re.sub(r"[^a-z0-9]+", "-", t.lower().replace("'", "")).strip("-")


PRE = '''
import math, random, heapq, bisect, itertools, functools, re, json
from collections import deque, defaultdict, Counter, OrderedDict
class TreeNode:
    def __init__(self, val=0, left=None, right=None): self.val, self.left, self.right = val, left, right
class Node:
    def __init__(self, val=0, next=None): self.val, self.next = val, next
def tree(xs):
    if not xs: return None
    r = TreeNode(xs[0]); q = deque([r]); i = 1
    while i < len(xs):
        n = q.popleft()
        for s in ("left", "right"):
            if i < len(xs):
                if xs[i] is not None: c = TreeNode(xs[i]); setattr(n, s, c); q.append(c)
                i += 1
    return r
def linked(xs):
    h = None
    for x in reversed(xs): h = Node(x, h)
    return h
def values(n):
    o = []
    while n and len(o) < 50: o.append(n.val); n = n.next
    return o
def inorder_list(t): return inorder_list(t.left) + [t.val] + inorder_list(t.right) if t else []
def level_list(t):
    o, q = [], deque([t])
    while q:
        n = q.popleft()
        if n: o.append(n.val); q += [n.left, n.right]
    return o
'''
NODE = ["class Node:", "    def __init__(self, val=0, next=None):", "        self.val, self.next = val, next", ""]
TNODE = ["class TreeNode:", "    def __init__(self, val=0, left=None, right=None):", "        self.val, self.left, self.right = val, left, right", ""]
LINKED = ["def linked(values):", "    head = None", "    for v in reversed(values):", "        head = Node(v, head)", "    return head", ""]
TREE = ["def tree(values):", "    root = TreeNode(values[0])", "    row, i = deque([root]), 1", "    while i < len(values):", "        node = row.popleft()", "        for side in (\"left\", \"right\"):",
        "            if i < len(values) and values[i] is not None:", "                setattr(node, side, TreeNode(values[i]))", "                row.append(getattr(node, side))", "            i += 1", "    return root", ""]
MODS = ["math", "random", "heapq", "bisect", "itertools", "functools", "re", "json"]
COLS = ["deque", "defaultdict", "Counter", "OrderedDict"]


def prelude(code):
    """The imports and small classes this program uses but does not define itself."""
    t = ast.parse("\n".join(code))
    made = {n.id for n in ast.walk(t) if isinstance(n, ast.Name) and not isinstance(n.ctx, ast.Load)} | {n.name for n in ast.walk(t) if isinstance(n, (ast.FunctionDef, ast.ClassDef))} | {a.arg for n in ast.walk(t) if isinstance(n, ast.arguments) for a in n.args}
    made |= {(a.asname or a.name).split(".")[0] for n in ast.walk(t) if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names}
    used = {n.id for n in ast.walk(t) if isinstance(n, ast.Name)} - made
    body = []
    if "tree" in used: used |= {"TreeNode", "deque"}
    if "linked" in used: used.add("Node")
    if "Node" in used: body += NODE
    if "TreeNode" in used: body += TNODE
    if "linked" in used: body += LINKED
    if "tree" in used: body += TREE
    mods = [m for m in MODS if m in used]; cols = [c for c in COLS if c in used]
    head = (["import " + ", ".join(mods)] if mods else []) + (["from collections import " + ", ".join(cols)] if cols else [])
    if head and not body: head.append("")
    elif head: head.append("")
    return head + body


SCALAR = (int, float, bool, str, type(None))


def short(v, n=44):
    if isinstance(v, float):
        if v in (float("inf"), float("-inf")): return "∞" if v > 0 else "−∞"
        s = f"{v:.4f}".rstrip("0").rstrip(".") if abs(v) < 1e9 and abs(v) >= 1e-4 or v == 0 else f"{v:.3g}"
        return s if s not in ("-0", "") else "0"
    if isinstance(v, str): s = v
    elif isinstance(v, (list, tuple)) and len(v) < 40:
        a, b = ("[", "]") if isinstance(v, list) else ("(", ")")
        s = a + ", ".join(short(x) if not isinstance(x, str) else x for x in v) + b
    elif isinstance(v, collections.deque): return short(list(v), n)
    elif isinstance(v, (set, frozenset)): s = "{" + ", ".join(short(x) for x in sorted(v, key=str)) + "}" if v else "empty"
    elif isinstance(v, dict): s = "{" + ", ".join(f"{short(k)}: {short(x)}" for k, x in v.items()) + "}"
    elif is_tree(v) or is_ll(v): s = "node " + short(v.val if hasattr(v, "val") else v)
    elif callable(v): s = getattr(v, "__name__", "function")
    elif hasattr(v, "__dict__") and type(v).__repr__ is object.__repr__:
        s = type(v).__name__ + "(" + ", ".join(f"{k}={short(x, 14)}" for k, x in vars(v).items() if not k.startswith("_")) + ")"
    else: s = str(v)
    s = s.replace("\n", "⏎")
    return s if len(s) <= n else s[: n - 1] + "…"


def is_tree(v): return hasattr(v, "left") and hasattr(v, "right") and hasattr(v, "val")
def is_ll(v): return hasattr(v, "next") and hasattr(v, "val")
def simple(v): return isinstance(v, SCALAR)


def chain(v):
    """A readable one-line form for lists of nodes and trees."""
    if is_ll(v):
        o, seen = [], set()
        while v is not None and id(v) not in seen: seen.add(id(v)); o.append(short(v.val)); v = v.next
        return " → ".join(o) + (f" → back to {short(v.val)}" if v is not None else "")
    if is_tree(v):
        o, q = [], [v]
        while q:
            n = q.pop(0)
            if n is not None: o.append(short(n.val)); q += [n.left, n.right]
        return "tree of " + ", ".join(o)
    if isinstance(v, (list, tuple)) and v and any(is_ll(x) or is_tree(x) for x in v): return "   ".join(chain(x) for x in v)
    return '"' + short(v, 70) + '"' if isinstance(v, str) else short(v, 96)


class Lesson:
    def __init__(self, n, title, cat, text, where):
        self.n, self.title, self.cat, self.where = n, title, cat, where
        self.desc = self.idea = ""; self.cost = []; self.hide = set(); self.call = self.expect = None
        self.lang = "python"; self.steps = []; code = []; self.notes = {}; self.attrs = []; self.gin = []; self.gout = ""; self.pre = {}; self.top = 0; self.fin = []; self.fout = ""
        for ln in text.split("\n"):
            if ln.startswith("? "): self.desc = ln[2:].strip()
            elif ln.startswith("* "): self.idea = ln[2:].strip()
            elif ln.startswith("! "): self.cost = [x.strip() for x in ln[2:].split("|")]
            elif ln.startswith("- "): self.hide |= set(ln[2:].split())
            elif ln.startswith("+ "): self.attrs = ln[2:].split()
            elif ln.startswith("<= "): self.fout = ln[3:].strip()
            elif ln.startswith("< "): self.fin.append([x.strip() for x in ln[2:].split("|", 1)])
            elif ln.startswith("> "): self.call = ln[2:].strip()
            elif ln.startswith("= "): self.expect = ln[2:].strip()
            elif ln.startswith("%"): self.lang = ln[1:].strip()
            elif ln.startswith("~ "): self.steps.append(ln[2:])
            else: code.append(ln.rstrip())
        while code and not code[-1]: code.pop()
        while code and not code[0]: code.pop(0)
        head = prelude([self.split(x)[0] for x in code]) if self.lang == "python" else []
        self.code = head[:]; self.top = len(head)
        for i, ln in enumerate(code, 1 + len(head)):
            if self.lang == "python":
                c, note = self.split(ln)
                if note: self.notes[i] = note
                self.code.append(c)
            else: self.code.append(ln)

    @staticmethod
    def split(ln):
        q = None; i = 0
        while i < len(ln):
            ch = ln[i]
            if q:
                if ch == "\\": i += 1
                elif ch == q: q = None
            elif ch in "'\"": q = ch
            elif ch == "#": return ln[:i].rstrip(), ln[i + 1:].strip()
            i += 1
        return ln.rstrip(), None

    # ---------- python: run and record ----------
    def build(self):
        return self.scripted() if self.lang != "python" else self.traced()

    def analyse(self, src):
        t = ast.parse(src)
        self.subs = collections.defaultdict(list); self.ptr = collections.defaultdict(list)
        self.cond = {}; self.loops = {}; self.gnames = set(); self.walks = {}; self.iterable = set(); self.at = collections.defaultdict(dict)
        for nd in ast.walk(t):
            if isinstance(nd, (ast.If, ast.While)):
                pure = not any(isinstance(x, (ast.NamedExpr, ast.Yield, ast.Await)) or (isinstance(x, ast.Call) and not (isinstance(x.func, ast.Name) and x.func.id in ("len", "abs", "sum", "min", "max", "all", "any", "ord", "isinstance", "int", "set", "sorted", "tuple", "str") or isinstance(x.func, ast.Attribute) and x.func.attr in ("isdigit", "isalpha", "isalnum", "get", "startswith", "endswith", "isspace", "issubset", "lower", "upper", "count", "values", "keys", "items", "isupper", "islower", "full", "empty"))) for x in ast.walk(nd.test))
                self.cond[nd.lineno] = (compile(ast.Expression(nd.test), "c", "eval") if pure else None, isinstance(nd, ast.While), nd.body[0].lineno, nd.body[-1].end_lineno, ast.unparse(nd.test))
            if isinstance(nd, ast.For):
                self.loops[nd.lineno] = (nd.body[0].lineno, nd.body[-1].end_lineno)
                it, tg = nd.iter, nd.target
                if isinstance(it, ast.Name) and isinstance(tg, ast.Name): self.walks[nd.lineno] = (it.id, tg.id); self.iterable.add(it.id)
                if isinstance(it, ast.Call) and isinstance(it.func, ast.Name) and it.func.id == "enumerate" and len(it.args) == 1 and isinstance(it.args[0], ast.Name) and isinstance(tg, ast.Tuple) and isinstance(tg.elts[0], ast.Name):
                    self.walks[nd.lineno] = (it.args[0].id, tg.elts[0].id); self.iterable.add(it.args[0].id)
            if isinstance(nd, ast.Subscript) and not isinstance(nd.slice, ast.Slice):
                base, idx = nd, []
                while isinstance(base, ast.Subscript) and not isinstance(base.slice, ast.Slice): idx.insert(0, base.slice); base = base.value
                if not isinstance(base, ast.Name) or len(idx) > 2: continue
                if any(isinstance(x, ast.Call) for s in idx for x in ast.walk(s)): continue
                if nd.lineno == nd.end_lineno:
                    self.subs[nd.lineno].append((base.id, [compile(ast.Expression(s), "s", "eval") for s in idx]))
                if len(idx) == 1 and isinstance(idx[0], ast.Name) and idx[0].id not in self.ptr[base.id]: self.ptr[base.id].append(idx[0].id)
                if len(idx) == 1 and isinstance(idx[0], ast.BinOp) and isinstance(idx[0].left, ast.Name) and isinstance(idx[0].right, ast.Constant) and idx[0].left.id not in self.ptr[base.id] and len(self.ptr[base.id]) < 3: self.ptr[base.id].append(idx[0].left.id)
        for nd in ast.walk(t):
            if isinstance(nd, ast.Subscript) and isinstance(nd.value, ast.Name) and nd.value.id in ("graph", "adj") and isinstance(nd.slice, ast.Name): self.gnames.add(nd.slice.id)
            if isinstance(nd, (ast.For, ast.comprehension)) and any(isinstance(x, ast.Name) and x.id in ("graph", "adj") for x in ast.walk(nd.iter)):
                for x in ast.walk(nd.target):
                    if isinstance(x, ast.Name): self.gnames.add(x.id); break

    def traced(self):
        src = "\n".join(self.code)
        self.analyse(src)
        g = {"__name__": "lab"}
        exec(PRE, g)
        base = set(g)
        g["print"] = lambda *a, **k: self.out.append(" ".join(str(x) for x in a))
        self.out = []; self.frames = []; self.prev = {}; self.stack = []; self.last = {}
        fname = f"<lab{self.n}>"
        script = self.call is None
        exec("\n".join(self.code[: self.top]), g); base |= {"Node", "TreeNode", "linked", "tree"}
        codeobj = compile("\n" * self.top + "\n".join(self.code[self.top:]), fname, "exec")
        self.reads(src)
        self.g, self.base, self.script = g, base | {"print", "__builtins__"}, script
        self.roots = []

        def tr(fr, ev, arg):
            if fr.f_code.co_filename != fname: return None
            nm = fr.f_code.co_name
            if nm.startswith("<") and nm != "<module>": return None
            if ev == "call":
                if nm != "<module>":
                    args = [fr.f_locals.get(a) for a in fr.f_code.co_varnames[: fr.f_code.co_argcount]]
                    if args and hasattr(args[0], "__dict__") and fr.f_code.co_varnames[:1] == ("self",): args = args[1:]
                    self.stack.append((nm, ", ".join("…" if isinstance(a, (list, dict, set)) and len(a) > 6 or is_tree(a) and False else short(a, 22) for a in args)))
                self.last[id(fr)] = None
                return tr
            if ev == "line" and self.last.get(id(fr)) in self.walks:
                w = self.last[id(fr)]; a, b = self.loops[w]; nm2 = self.walks[w][0]
                if a <= fr.f_lineno <= b: self.at[id(fr)][nm2] = [self.walks[w][1], self.at[id(fr)].get(nm2, ["", -1])[1] + 1]
                else: self.at[id(fr)].pop(nm2, None)
            if ev == "line":
                if self.last.get(id(fr)) == fr.f_lineno and fr.f_lineno not in self.cond and fr.f_lineno not in self.loops: return tr  # inlined comprehension
                self.flush(fr, fr.f_lineno)
                self.pre[id(fr)] = self.goes_in(fr, fr.f_lineno)
                self.before(fr, fr.f_lineno)
                self.last[id(fr)] = fr.f_lineno
            elif ev == "return":
                ln = self.last.get(id(fr))
                self.flush(fr, None, ret=arg)
                self.last.pop(id(fr), None)
                if not (fr.f_code.co_flags & 0x20): self.at.pop(id(fr), None)
                if nm != "<module>" and self.stack: self.stack.pop()
            elif ev == "exception":
                pass
            return tr

        old = sys.gettrace()
        res = None
        random.seed(7)
        try:
            if script:
                sys.settrace(tr)
                exec(codeobj, g)
            else:
                exec(codeobj, g)
                cn = ast.parse(self.call, mode="eval").body
                if isinstance(cn, ast.Call) and isinstance(cn.func, ast.Name) and not any(isinstance(x, ast.Starred) for x in cn.args) and isinstance(g.get(cn.func.id), types.FunctionType):
                    fn = g[cn.func.id]
                    args = [eval(compile(ast.Expression(a), "<arg>", "eval"), g) for a in cn.args]
                    kw = {k.arg: eval(compile(ast.Expression(k.value), "<arg>", "eval"), g) for k in cn.keywords}
                    names = list(fn.__code__.co_varnames[: fn.__code__.co_argcount]) + ["more"] * len(args)
                    self.gin = [[n, ast.unparse(a) if callable(v) and not hasattr(v, "__dict__") or isinstance(v, types.FunctionType) else chain(v)] for n, v, a in list(zip(names, args, cn.args)) + [(k.arg, kw[k.arg], k.value) for k in cn.keywords]]
                    sys.settrace(tr)
                    res = fn(*args, **kw)
                else:
                    args = []; call = compile(self.call, "<call>", "eval")
                    sys.settrace(tr)
                    res = eval(call, g)
        finally:
            sys.settrace(old)
        if self.expect is not None:
            ok = eval(self.expect, g) if script else None
            if not script:
                want = eval(self.expect, g)
                ok = res == want or (isinstance(want, float) and abs(res - want) < 1e-6) or (is_ll(res) if res is not None else False) and g["values"](res) == want or (is_tree(res) if res is not None else False) and g["level_list"](res) == want
            if not ok: raise AssertionError(f"expected {self.expect!r}, got {res if not script else 'false'!r}")
        else: raise AssertionError("no '=' check")
        if script:
            for nd in ast.parse(src).body:
                if isinstance(nd, ast.Assign) and len(nd.targets) == 1:
                    tg, vl = nd.targets[0], nd.value
                    prs = list(zip(tg.elts, vl.elts)) if isinstance(tg, ast.Tuple) and isinstance(vl, ast.Tuple) and len(tg.elts) == len(vl.elts) else [(tg, vl)]
                    for a, b in prs:
                        try: val = ast.literal_eval(b)
                        except Exception: continue
                        if isinstance(a, ast.Name) and a.id not in self.hide and not a.id.startswith("_") and val not in ([], {}, (), "", None, 0, False) and a.id not in [x[0] for x in self.gin]: self.gin.append([a.id, chain(val)])
            self.gin = self.gin[:4]
            self.gout = "\n".join(self.out[-6:])
        else:
            shown = res if res is not None else next((a for a in args if isinstance(a, (list, dict, set))), None)
            self.gout = chain(shown) if shown is not None else "\n".join(self.out[-6:]) or "None"
        return self.pack()

    def reads(self, src):
        """For every line, the values it reads: names, node.val, a[i]."""
        self.rd = collections.defaultdict(list)
        ok = (ast.Name, ast.Attribute, ast.Subscript, ast.Constant, ast.BinOp, ast.operator, ast.UnaryOp, ast.unaryop, ast.Tuple, ast.expr_context)
        def pure(n): return all(isinstance(x, ok) for x in ast.walk(n))
        def visit(n):
            if isinstance(n, (ast.Lambda, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp, ast.FunctionDef, ast.ClassDef, ast.JoinedStr)):
                if isinstance(n, (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)): visit(n.generators[0].iter)
                return
            if isinstance(n, (ast.Subscript, ast.Attribute)) and isinstance(getattr(n, "ctx", None), ast.Load) and pure(n) and not isinstance(getattr(n, "slice", None), ast.Slice):
                self.rd[line].append((ast.unparse(n), compile(ast.Expression(n), "r", "eval"), [x.id for x in ast.walk(n) if isinstance(x, ast.Name)]))
                if isinstance(n, ast.Subscript): visit(n.slice)
                return
            if isinstance(n, ast.Subscript) and not isinstance(n.ctx, ast.Load): return visit(n.slice)
            if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute):
                for c in [n.func.value, *n.args, *[k.value for k in n.keywords]]: visit(c)
                return
            if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load): self.rd[line].append((n.id, compile(ast.Expression(n), "r", "eval"), [n.id]))
            for c in ast.iter_child_nodes(n): visit(c)
        for nd in ast.walk(ast.parse(src)):
            if not isinstance(nd, ast.stmt) or isinstance(nd, (ast.FunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom)): continue
            line = nd.lineno
            for part in ([nd.test] if isinstance(nd, (ast.If, ast.While)) else [nd.iter] if isinstance(nd, ast.For) else [] if isinstance(nd, (ast.With, ast.Try)) else [nd]): visit(part)
            if isinstance(nd, ast.AugAssign) and pure(nd.target):
                x = ast.parse(ast.unparse(nd.target), mode="eval").body; visit(x)

    def goes_in(self, fr, ln):
        if not self.notes.get(ln): return []
        loc = self.g if fr.f_code.co_name == "<module>" else {**self.g, **fr.f_locals}; o = []
        for name, code, ids in self.rd.get(ln, []):
            if any(n == name for n, _ in o) or any(i in self.hide or i not in loc for i in ids): continue
            try: v = eval(code, loc)
            except Exception: continue
            if isinstance(v, (types.FunctionType, types.ModuleType, type, types.BuiltinFunctionType, types.MethodType)) or callable(v): continue
            t = "node " + short(v.val) if is_ll(v) or is_tree(v) else '"' + short(v, 38) + '"' if isinstance(v, str) else short(v, 40)
            if t.startswith("<") or name == "self": continue
            o.append([name, t])
        return o[:4]

    def scope(self, fr):
        d = {}
        if self.script:
            d.update({k: v for k, v in self.g.items() if k not in self.base})
        if fr.f_code.co_name != "<module>": d.update(fr.f_locals)
        return {k: v for k, v in d.items() if k not in self.hide and not k.startswith("_") and not isinstance(v, (types.FunctionType, types.ModuleType, type, types.BuiltinFunctionType, types.MethodType, types.CodeType)) and not (callable(v) and not hasattr(v, "__dict__"))}

    def before(self, fr, ln):
        note = self.notes.get(ln)
        if note and ln in self.cond:
            code, _, a, b, _ = self.cond[ln]
            if code is not None:
                try: self.pend = bool(eval(code, {**self.g}, dict(fr.f_locals) if fr.f_code.co_name != "<module>" else self.g))
                except Exception: self.pend = None
                self.emit(fr, ln, note, cond=self.pend)

    def flush(self, fr, nxt, ret=None):
        ln = self.last.get(id(fr))
        if ln is None: return
        note = self.notes.get(ln)
        if not note: return
        if ln in self.cond:
            if self.cond[ln][0] is None:  # outcome from where it went
                a, b = self.cond[ln][2:4]
                self.emit(fr, ln, note, cond=nxt is not None and a <= nxt <= b)
            return
        if ln in self.loops:
            a, b = self.loops[ln]
            if nxt is None or not a <= nxt <= b: return
        text = self.code[ln - 1].strip()
        if text.startswith(("def ", "class ", "@")): return
        isret = nxt is None and text.startswith("return")
        self.emit(fr, ln, note, ret=ret if isret else None, isret=isret)

    def emit(self, fr, ln, note, cond=None, ret=None, isret=False):
        loc = dict(fr.f_locals)
        if cond is not None and "||" in note: note = note.split("||")[0 if cond else 1].strip()
        if not note: return
        env = {**self.g, **loc, "result": ret, "short": short}
        def fill(m):
            v = eval(m.group(1), env)
            return short(v, 110)
        try: msg = re.sub(r"\{([^{}]+)\}", fill, note)
        except Exception as e: raise AssertionError(f"line {ln} narration {note!r}: {e!r}")
        msg = re.sub(r"(?<![\w.])1 (steps|places|numbers|items|rows|groups|ways|votes)\b", lambda m: "1 " + m.group(1)[:-1], msg)
        f = {"l": ln, "m": msg}
        if cond is not None: f["c"] = int(cond)
        if isret: f["r"] = short(ret, 60)
        sc = self.scope(fr)
        cur, ptr = self.encode(sc, fr)
        f["_v"] = cur
        if self.pre.get(id(fr)): f["g"] = self.pre[id(fr)]
        hl = {}
        for name, idx in self.subs.get(ln, []):
            if name not in cur: continue
            try: k = [eval(c, env) for c in idx]
            except Exception: continue
            val = sc.get(name)
            if isinstance(val, (list, tuple, str)) and isinstance(k[0], int):
                if k[0] < 0: k[0] += len(val)
                if len(k) > 1 and isinstance(k[1], int) and k[1] < 0: k[1] += len(val[0])
            key = ",".join(short(x) for x in k)
            if key not in hl.setdefault(name, []): hl[name].append(key)
        if hl: f["h"] = hl
        it = {n: v[:] for n, v in self.at.get(id(fr), {}).items() if n in cur and cur[n]["t"] in ("a", "r") and v[1] < len(cur[n]["v"]) and v[0] not in self.ptr.get(n, [])}
        if it: f["i"] = it
        if len(self.stack) > (1 if not self.script else 0): f["s"] = [f"{a}({b})" for a, b in self.stack[-9:]]
        if self.out: f["o"] = self.out[-8:]
        self.frames.append(f)
        if len(self.frames) > MAXF: raise AssertionError(f"more than {MAXF} steps")

    def encode(self, sc, fr):
        cur = {}
        trees, lls = [], []
        for k, v in sc.items():
            if is_tree(v): trees.append((k, v))
            elif is_ll(v): lls.append((k, v))
        for a in self.attrs:
            me = fr.f_locals.get("self")
            if me is None: me = next((v for v in sc.values() if hasattr(v, a)), None)
            v = getattr(me, a, None)
            if v is not None and is_ll(v): lls.insert(0, (a, v))
        # nodes held by outer calls keep the whole structure visible
        back = fr.f_back
        while back is not None and back.f_code.co_filename.startswith("<lab"):
            for k, v in (back.f_locals if back.f_code.co_name != "<module>" else {}).items():
                if k.startswith("_") : continue
                if is_tree(v): trees.append((None, v))
                elif is_ll(v): lls.append((None, v))
            back = back.f_back
        for v in self.roots:
            (trees if is_tree(v) else lls).append((None, v))
        for k, v in trees + lls:
            if not any(v is r for r in self.roots) and len(self.roots) < 1: self.roots.append(v)
        if trees: cur["tree"] = self.enc_tree(trees)
        if lls: cur["list"] = self.enc_ll(lls)
        for k, v in sc.items():
            if is_tree(v) or is_ll(v) or self.attrs and any(hasattr(v, a) for a in self.attrs): continue
            e = self.enc(k, v, sc)
            if e is not None: cur[k] = e
        return cur, None

    def enc_tree(self, items):
        ids = {}
        reach = {}
        def walk(n, acc, depth=0):
            if n is None or not is_tree(n) or id(n) in acc or depth > 12: return
            acc.add(id(n)); walk(n.left, acc, depth + 1); walk(n.right, acc, depth + 1)
        uniq = []
        for k, v in items:
            if not any(v is u for u in uniq): uniq.append(v)
        for u in uniq: s = set(); walk(u, s); reach[id(u)] = s
        tops = [u for u in uniq if not any(id(u) in reach[id(w)] for w in uniq if w is not u)] or uniq[:1]
        lab = collections.defaultdict(list)
        for k, v in items:
            if k and k not in lab[id(v)]: lab[id(v)].append(k)
        def enc(n, seen=()):
            if n is None or id(n) in seen or len(seen) > 12: return 0
            extra = {}
            if hasattr(n, "color"): extra["c"] = n.color
            r = [short(n.val, 12), enc(n.left, seen + (id(n),)), enc(n.right, seen + (id(n),)), " ".join(lab.get(id(n), []))]
            if extra: r.append(extra["c"])
            return r
        return {"t": "tree", "v": [enc(u) for u in tops[:3]]}

    def enc_ll(self, items):
        lab = collections.defaultdict(list); starts = []
        for k, v in items:
            if k and k not in lab[id(v)]: lab[id(v)].append(k)
            if not any(v is s for s in starts): starts.append(v)
        reach = {}
        for s in starts:
            acc = set(); n = s.next
            while n is not None and id(n) not in acc: acc.add(id(n)); n = n.next
            reach[id(s)] = acc
        heads = [s for s in starts if not any(id(s) in reach[id(w)] for w in starts if w is not s)]
        for s in starts:  # pure cycles
            if not any(s is h or id(s) in reach[id(h)] for h in heads): heads.append(s)
        done, chains = set(), []
        for h in heads[:4]:
            ch, n = [], h
            while n is not None and id(n) not in done: done.add(id(n)); ch.append([short(n.val, 10), " ".join(lab.get(id(n), []))]); n = n.next
            chains.append([ch, None if n is None else short(n.val, 10)])
        return {"t": "ll", "v": chains}

    def enc(self, k, v, sc):
        if isinstance(v, bool) or v is None or isinstance(v, (int, float)): return {"t": "s", "v": short(v)}
        if isinstance(v, str):
            if (k in self.ptr or k in getattr(self, 'iterable', ())) and 1 < len(v) <= 24: return {"t": "a", "v": list(v)}
            return {"t": "s", "v": '"' + short(v, 60) + '"'}
        if isinstance(v, (range,)): return {"t": "s", "v": str(v)}
        if isinstance(v, dict):
            if k in ("graph", "adj") and v and all(isinstance(x, (list, dict, set, tuple)) for x in v.values()):
                nodes = list(v); edges = []
                for a, ns in v.items():
                    for b in (sorted(ns, key=str) if isinstance(ns, set) else ns):
                        w = ns[b] if isinstance(ns, dict) else None
                        if isinstance(b, tuple): b, w = b[0], b[1]
                        if b not in nodes: nodes.append(b)
                        edges.append([short(a), short(b)] + ([short(w)] if w is not None else []))
                on = [short(sc[x]) for x in self.gnames if x in sc and simple(sc[x])]
                done = []
                for nm in ("seen", "visited", "done", "order", "color", "colour", "dist", "comp", "in_tree"):
                    if nm in sc and isinstance(sc[nm], (set, dict, list)):
                        done = [short(x) for x in (sc[nm]) if not isinstance(sc[nm], dict) or sc[nm][x] not in (None, float("inf"))]; break
                nodes = self.arrange(nodes, edges)
                return {"t": "g", "n": [short(x) for x in nodes], "e": edges, "on": on, "d": done}
            return {"t": "d", "v": [[short(a, 24), short(b, 34)] for a, b in list(v.items())[:14]], "n": len(v)}
        if isinstance(v, (set, frozenset)): return {"t": "c", "v": [short(x, 24) for x in sorted(v, key=lambda x: (str(type(x)), x) if isinstance(x, (int, str)) else ("z", str(x)))[:24]]}
        if isinstance(v, (list, tuple, collections.deque)):
            v = list(v)
            if len(v) > 1 and all(isinstance(r, (list, tuple, str)) for r in v) and len({len(r) for r in v}) == 1 and len(v[0]) > 1 and len(v) <= 12 and len(v[0]) <= 14 and all(simple(x) for r in v for x in r) and not (all(isinstance(r, str) for r in v) and k not in ("grid", "board", "image", "maze", "field", "picture")) and not all(isinstance(r, tuple) for r in v):
                return {"t": "m", "v": [[short(x, 7) for x in r] for r in v]}
            if len(v) <= 26 and all(simple(x) for x in v) and max([len(short(x, 99)) for x in v] or [0]) <= 7: return {"t": "a", "v": [short(x, 7) for x in v]}
            return {"t": "r", "v": [short(x, 56) for x in v[:12]], "n": len(v)}
        if hasattr(v, "__dict__") or hasattr(v, "__slots__"):
            fs = vars(v) if hasattr(v, "__dict__") else {}
            fs = {a: b for a, b in fs.items() if not a.startswith("_") and not callable(b)}
            if not fs: return None
            return {"t": "o", "k": type(v).__name__, "v": [[a, short(b, 40)] for a, b in list(fs.items())[:8]]}
        return None

    def arrange(self, nodes, edges):
        """Order the points on the circle so that few lines cross."""
        key = str(sorted(map(str, nodes)))
        cache = self.__dict__.setdefault("_arr", {})
        if key in cache: return cache[key]
        import itertools
        names = {short(n): n for n in nodes}; E = {tuple(sorted((a, b))) for a, b, *_ in edges if a != b}
        best = None
        if 3 < len(nodes) <= 8:
            first, rest = nodes[0], nodes[1:]
            for perm in itertools.permutations(rest):
                pos = {short(n): i for i, n in enumerate((first,) + perm)}
                L = [tuple(sorted((pos[a], pos[b]))) for a, b in E]
                x = sum(1 for (a, b), (c, d) in itertools.combinations(L, 2) if a < c < b < d or c < a < d < b)
                if best is None or x < best[0]: best = (x, [first, *perm])
                if best[0] == 0: break
        cache[key] = best[1] if best else nodes
        return cache[key]

    # ---------- other languages: scripted steps, code still compiled and run ----------
    def scripted(self):
        self.frames = []; self.ptr = {}; cur = {}
        g = {"none": None, "true": True, "false": False}
        for st in self.steps:
            a, b, m = [x.strip() for x in st.split("|", 2)]
            was = {k: (v["v"] if v["t"] == "s" else short(v["v"], 40)) for k, v in cur.items() if v}
            for part in [p.strip() for p in b.split(";") if p.strip()]:
                if part.startswith("-"): cur.pop(part[1:].strip(), None); continue
                k, v = part.split("=", 1); k = k.strip(); v = v.strip()
                try: val = ast.literal_eval(v)
                except Exception: val = v
                cur[k] = self.enc(k, val, {}) if not isinstance(val, str) else {"t": "s", "v": val}
            words = set(re.findall(r"[A-Za-z_]\w*", re.sub(r'"[^"]*"|\'[^\']*\'', "", self.code[int(a) - 1]))) if 1 <= int(a) <= len(self.code) else set()
            gi = [[k, was[k]] for k in was if k in words][:4]
            f = {"l": int(a), "m": m, "_v": dict(cur)}
            if gi: f["g"] = gi
            self.frames.append(f)
            if not 1 <= int(a) <= len(self.code) or not self.code[int(a) - 1].strip(): raise AssertionError(f"bad line {a}")
        if self.expect is None: raise AssertionError("no '=' check")
        got = self.run_other()
        if got is not None and got != self.expect: raise AssertionError(f"program printed {got!r}, expected {self.expect!r}")
        self.gout = self.expect.replace(" / ", "\n")
        return self.pack()

    def run_other(self):
        src = "\n".join(self.code)
        d = tempfile.mkdtemp()
        if self.lang in ("js", "ts"):
            p = os.path.join(d, "a.mts" if self.lang == "ts" else "a.mjs" if "import " in src or "await" in src else "a.cjs"); open(p, "w").write(src)
            r = subprocess.run(["node", "--no-warnings", "--experimental-strip-types", p], capture_output=True, text=True, timeout=20)
        elif self.lang == "cpp":
            p = os.path.join(d, "a.cpp"); open(p, "w").write("#include <bits/stdc++.h>\nusing namespace std;\n" + src)
            c = subprocess.run(["g++", "-std=c++20", "-w", "-o", d + "/a", p], capture_output=True, text=True)
            if c.returncode: raise AssertionError(c.stderr[:500])
            r = subprocess.run([d + "/a"], capture_output=True, text=True, timeout=10)
        elif self.lang == "rust":
            import shutil
            if not shutil.which("rustc"): self.unchecked = True; return None
            p = os.path.join(d, "a.rs"); open(p, "w").write(src)
            c = subprocess.run(["rustc", "--edition", "2021", "-A", "warnings", "-o", d + "/a", p], capture_output=True, text=True)
            if c.returncode: raise AssertionError(c.stderr[:700])
            r = subprocess.run([d + "/a"], capture_output=True, text=True, timeout=10)
        if r.returncode: raise AssertionError(r.stderr[:500])
        return " / ".join(r.stdout.strip().split("\n"))

    def pack(self):
        if len(self.frames) < 3: raise AssertionError(f"only {len(self.frames)} steps")
        prev, out = {}, []
        for f in self.frames:
            cur = f.pop("_v")
            ch = {k: v for k, v in cur.items() if prev.get(k) != v}
            rm = [k for k in prev if k not in cur]
            if ch: f["v"] = ch
            if rm: f["x"] = rm
            prev = cur; out.append(f)
        if not self.desc or not self.idea: raise AssertionError("missing ? or * line")
        return {"n": self.n, "title": self.title, "cat": self.cat, "slug": slugify(self.title), "desc": self.desc, "idea": self.idea,
                "cost": self.cost, "lang": self.lang, "code": self.code, "ptr": {k: v for k, v in self.ptr.items() if v}, "in": self.fin or self.gin, "out": self.fout or self.gout, "cond": {str(l): c[4] for l, c in getattr(self, "cond", {}).items() if any(f["l"] == l and "c" in f for f in out)}, "f": out}


def main():
    C = concepts(); only = {int(x) for x in sys.argv[1:] if x.isdigit()}; quiet = "-q" in sys.argv
    os.makedirs(OUT, exist_ok=True)
    good, bad, index = {}, [], []; extra = []; named = {x for x in sys.argv[1:] if not x.isdigit() and x[0] != "-"}
    for fn in sorted(os.listdir(os.path.join(HERE, "src"))):
        txt = open(os.path.join(HERE, "src", fn), encoding="utf8").read()
        for blk in re.split(r"^(?=@(?:\d+\s*$|= ))", txt, flags=re.M):
            x = re.match(r"@= (.+)\n", blk)
            if x:
                slug, title, cat = [p.strip() for p in x.group(1).split("|")]
                if (only or named) and slug not in named: continue
                try: d = Lesson(0, title, cat, blk[x.end():], fn).build()
                except BaseException as e: bad.append((slug, fn, f"{type(e).__name__}: {e}"[:420])); continue
                d["slug"] = slug; extra.append(d); continue
            if named: continue
            m = re.match(r"@(\d+)\s*\n", blk)
            if not m: continue
            n = int(m.group(1))
            if only and n not in only: continue
            if n in good: bad.append((n, fn, "duplicate")); continue
            try:
                L = Lesson(n, *C[n], blk[m.end():], fn); d = L.build(); good[n] = d
                if getattr(L, "unchecked", False): d["unchecked"] = 1
            except BaseException as e:
                if isinstance(e, KeyboardInterrupt): raise
                bad.append((n, fn, f"{type(e).__name__}: {e}"[:420]))
    slugs = collections.Counter(d["slug"] for d in good.values())
    for d in extra: json.dump(d, open(os.path.join(OUT, d["slug"] + ".json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    for n, d in sorted(good.items()):
        if slugs[d["slug"]] > 1: bad.append((n, "", "slug clash " + d["slug"]))
        json.dump({k: v for k, v in d.items() if k != "unchecked"}, open(os.path.join(OUT, d["slug"] + ".json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
        index.append([n, d["slug"], d["desc"], len(d["f"])])
    if not only and not named: json.dump(index, open(os.path.join(FRONT, "lib", "lab-index.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    for b in bad: print("BAD", *b)
    st = [len(d["f"]) for d in [*good.values(), *extra]]
    print(f"{len(good)} good, {len(bad)} bad, steps min {min(st or [0])} max {max(st or [0])}", "" if only or named else f"missing {len(C) - len(good)}")
    if quiet: return
    if only or named:
        for d in [*good.values(), *extra]:
            print(d["title"], "IN", d["in"], "OUT", repr(d["out"]))
            for f in d["f"]: print(f.get("g", ""), "|", f["l"], f["m"], {k: v.get("v") for k, v in f.get("v", {}).items()}, f.get("h", ""), f.get("c", ""), f.get("s", ""))


if os.environ.get("PYTHONHASHSEED") != "0": os.execve(sys.executable, [sys.executable, *sys.argv], {**os.environ, "PYTHONHASHSEED": "0"})  # same output every time
main()
