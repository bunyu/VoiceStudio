"""Insert locale keys after an anchor key in every locale file, keeping line endings.

usage: python add_locale_keys.py <locales_dir> <spec.json>
spec: {"anchor": "<unique key name in the anchor line>",
       "entries": [{"key": "name", "en": "...", "fr": "..."}]}
Entries may nest: {"key": "music", "children": [...]} creates an object.
Other locales get the English text. Re-running skips files that already have the first key.
"""
import json
import os
import re
import sys


def render(entries, lang, indent):
    out = []
    for n, e in enumerate(entries):
        comma = "," if n < len(entries) - 1 else ""
        if "children" in e:
            out.append(f'{indent}"{e["key"]}": {{')
            out += render(e["children"], lang, indent + "  ")
            out.append(f"{indent}}}{comma}")
        else:
            text = e.get(lang, e["en"])
            out.append(f'{indent}"{e["key"]}": {json.dumps(text, ensure_ascii=False)}{comma}')
    return out


def main(locales_dir, spec_path):
    spec = json.load(open(spec_path, encoding="utf-8"))
    anchor = re.compile(r'^(\s*)"' + re.escape(spec["anchor"]) + r'":')
    first = spec["entries"][0]["key"]
    for name in sorted(os.listdir(locales_dir)):
        if not name.endswith(".json"):
            continue
        path = os.path.join(locales_dir, name)
        raw = open(path, encoding="utf-8", newline="").read()
        nl = "\r\n" if "\r\n" in raw else "\n"
        lines = raw.split(nl)
        idx = next((i for i, ln in enumerate(lines) if anchor.match(ln)), None)
        if idx is None:
            sys.exit(f"{name}: anchor {spec['anchor']!r} not found")
        indent = anchor.match(lines[idx]).group(1)
        # Anchor may open an object ("key": {) — then insert as its first children.
        opens = lines[idx].rstrip().endswith("{")
        if opens:
            indent += "  "
        window = lines[idx + 1: idx + 1 + 400]
        if any(ln.strip().startswith(f'"{first}":') and ln.startswith(indent + '"') for ln in window[:200]):
            print(f"{name}: already has {first}, skipped")
            continue
        lang = name[:-5]
        new = render(spec["entries"], lang, indent)
        if opens or lines[idx].rstrip().endswith(","):
            new[-1] += ","  # something follows the inserted block
        else:
            lines[idx] = lines[idx].rstrip() + ","  # anchor was last; block is now last
        lines[idx + 1: idx + 1] = new
        text = nl.join(lines)
        json.loads(text)  # validate BEFORE writing
        open(path, "w", encoding="utf-8", newline="").write(text)
        print(f"{name}: +{len(new)} lines")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
