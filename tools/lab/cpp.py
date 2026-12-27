"""C++ versions of the Python lessons. Each tools/lab/cpp/<slug>.cpp marks its lines with //@N, the matching Python line.
The line after --- is a test: it is compiled and run, and must print exactly what the Python lesson returns."""
import json, pathlib, re, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).parent
DATA = HERE / ".." / ".." / "frontend" / "data"
HEAD = ["#include <bits/stdc++.h>", "using namespace std;", ""]
SHOW = r'''
void show(int x) { cout << x; }
void show(char x) { cout << x; }
void show(bool x) { cout << (x ? "True" : "False"); }
template <class T> void show(const vector<T>& v) { cout << "["; for (size_t i = 0; i < v.size(); i++) { if (i) cout << ", "; show(T(v[i])); } cout << "]"; }
'''

(DATA / "labcpp").mkdir(exist_ok=True)
bad, done = [], 0
for src in sorted((HERE / "cpp").glob("*.cpp")):
    slug = src.stem
    lesson = json.loads((DATA / "lab" / f"{slug}.json").read_text(encoding="utf8"))
    body, test = src.read_text(encoding="utf8").split("\n--- ")
    code, at = list(HEAD), {}
    for line in body.split("\n"):
        m = re.search(r"\s*//@(\d+)$", line)
        if m:
            line = line[: m.start()]
            at[int(m.group(1))] = len(code) + 1
        code.append(line)
    with tempfile.TemporaryDirectory() as tmp:
        p = pathlib.Path(tmp)
        (p / "a.cpp").write_text("\n".join(code) + SHOW + "int main() { " + test.strip() + " }\n", encoding="utf8")
        build = subprocess.run(["g++", "-std=c++17", "-o", str(p / "a"), str(p / "a.cpp")], capture_output=True, text=True)
        if build.returncode:
            bad.append((slug, build.stderr[:600])); continue
        got = subprocess.run([str(p / "a")], capture_output=True, text=True, timeout=10).stdout.strip()
    lost = sorted({f["l"] for f in lesson["f"]} - set(at))
    if got != str(lesson["out"]) or lost:
        bad.append((slug, f"printed {got!r}, expected {lesson['out']!r}, unmarked lines {lost}")); continue
    (DATA / "labcpp" / f"{slug}.json").write_text(json.dumps({"code": code, "at": at}, separators=(",", ":")), encoding="utf8")
    done += 1
for slug, why in bad:
    print(slug, why)
print(done, "ok,", len(bad), "failed")
sys.exit(1 if bad else 0)
