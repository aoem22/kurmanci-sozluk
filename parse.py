"""Parse the packed Kurmanji–Turkish–English dictionary xlsx into clean JSON.

Each source cell looks like:
  HEADWORD turkish_gloss English: english_gloss (phonetic) Kurdish example. (Turkish translation.)
"""
import json
import re
import sys
import unicodedata
import pandas as pd

SRC = "/Users/alanozalp/Downloads/Sözlük 4.xlsx"
OUT = "/Users/alanozalp/sözlük/data/dictionary.json"


def kind(tok: str) -> str:
    """Classify a token by its letter casing.

    'head'    -> ALL-CAPS or caps-dominant (Kurmanji headword material)
    'turkish' -> lowercase-dominant or a 50/50 tie like 'On' (gloss material)
    'neutral' -> no letters at all: numbers, '...', punctuation
    """
    u = sum(1 for c in tok if c.isupper())
    l = sum(1 for c in tok if c.islower())
    if u == 0 and l == 0:
        return "neutral"
    if l > u or u == l:
        return "turkish"
    return "head"


def split_headword(left: str):
    """Separate the Kurmanji headword (ALL-CAPS by convention) from the Turkish gloss.

    The headword always comes first, so the first token is always part of it; we then
    extend through any non-Turkish tokens. Trailing numbers (e.g. the '8' in
    '8Ê NÎSANÊ 8 Nisan') belong to the gloss, and a duplicated acronym ('AFAD AFAD',
    'EW O') is its own gloss.
    """
    toks = left.split()
    if not toks:
        return "", ""

    head = [toks[0]]
    i = 1
    while i < len(toks) and kind(toks[i]) != "turkish":
        head.append(toks[i])
        i += 1
    rest = toks[i:]

    # A number/punctuation token sitting at the headword/gloss seam belongs to the gloss.
    while len(head) > 1 and kind(head[-1]) == "neutral" and any(kind(h) == "head" for h in head[:-1]):
        rest.insert(0, head.pop())

    # Acronym duplicated as its own gloss: "AFAD AFAD" -> AFAD / AFAD.
    if not rest and len(head) >= 2:
        rest = [head.pop()]

    return " ".join(head), " ".join(rest)


PAREN = re.compile(r"\(([^()]*)\)")


def parse_cell(s: str):
    s = unicodedata.normalize("NFC", str(s)).strip()
    if "English:" not in s:
        return None
    left, right = s.split("English:", 1)
    headword, turkish = split_headword(left.strip())
    if not headword or not turkish:
        return None
    right = right.strip()

    # First parenthetical after the English gloss = phonetic pronunciation.
    m = PAREN.search(right)
    if not m:
        return None
    english = right[: m.start()].strip()
    phonetic = m.group(1).strip()
    rest = right[m.end():].strip()

    # Last parenthetical in the remainder = Turkish translation of the example.
    example, example_tr = rest, ""
    parens = list(PAREN.finditer(rest))
    if parens:
        last = parens[-1]
        example = rest[: last.start()].strip()
        example_tr = last.group(1).strip()

    if not english:
        return None
    return {
        "kurmanji": headword,
        "turkish": turkish,
        "english": english,
        "phonetic": phonetic,
        "example": example,
        "exampleTr": example_tr,
    }


def main():
    df = pd.read_excel(SRC, sheet_name="Sayfa1", header=None)
    rows = df[1].dropna().astype(str).tolist()
    entries, dropped = [], []
    for r in rows:
        e = parse_cell(r)
        (entries if e else dropped).append(e if e else r)

    print(f"parsed   : {len(entries)}")
    print(f"dropped  : {len(dropped)}")
    if "--show-dropped" in sys.argv:
        for d in dropped:
            print("  DROP:", d[:90])
    if "--sample" in sys.argv:
        import random
        random.seed(3)
        for e in random.sample(entries, 12):
            print(json.dumps(e, ensure_ascii=False, indent=2))

    if "--write" in sys.argv:
        import os
        os.makedirs("/Users/alanozalp/sözlük/data", exist_ok=True)
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))
        print(f"wrote    : {OUT}")


if __name__ == "__main__":
    main()
