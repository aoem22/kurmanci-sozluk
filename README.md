# ☀️ Zelal — Kurmancî · Türkçe · English

A fun, interactive web app for learning Kurdish (Kurmanji) from your dictionary —
**12,954 words and example sentences**, with three study modes and progress tracking.

![modes](https://img.shields.io/badge/modes-Dictionary%20·%20Flashcards%20·%20Quiz-F4B740)

## ✨ Features

- **🏠 Ana Sayfa (Home)** — daily streak, XP, level, words mastered, quiz accuracy, and a *word of the day*.
- **📖 Sözlük (Dictionary)** — instant, accent-insensitive search (type `soz` to find `söz`) plus an A–Z filter that includes the Kurmanji letters (Ç, Ê, Î, Ş, Û). Every entry shows the Turkish + English gloss, phonetic spelling, and an example sentence with its translation.
- **🃏 Kartlar (Flashcards)** — flip cards in any direction (Kurmancî ↔ Türkçe ↔ English). Mark cards "knew it / didn't" to build your mastered list; study *all*, *not-yet-mastered*, or *favorites*.
- **🎯 Test (Quiz)** — multiple-choice with instant feedback, scoring, streak bonuses, and a results screen.
- **Extras** — ⭐ favorites, ✓ mastered tracking, 🔊 text-to-speech, 🌙/☀️ dark & light themes, confetti, full keyboard support, and a responsive mobile layout.

All progress is saved locally in your browser (`localStorage`). Nothing is uploaded anywhere.

## ▶️ How to run

**Option A — just open it.** Double-click `index.html`. The data is bundled as plain
JavaScript, so it works straight from the file system, no server needed.

**Option B — local server** (recommended; some browsers restrict `file://`):

```bash
cd "~/sözlük"
python3 -m http.server 8777
# then open http://localhost:8777
```

## ⌨️ Keyboard shortcuts

| Where       | Key            | Action                |
|-------------|----------------|-----------------------|
| Flashcards  | `Space`        | Flip the card         |
| Flashcards  | `→`            | "Biliyorum" (knew it) |
| Flashcards  | `←`            | "Bilmiyorum"          |
| Quiz        | `1`–`4`        | Pick an answer        |
| Quiz        | `Enter`        | Next question         |

## 🗂️ Project structure

```
sözlük/
├── index.html          # markup + view containers
├── styles.css          # all styling (warm "sun" theme, dark/light)
├── app.js              # router, dictionary, flashcards, quiz, gamification
├── parse.py            # converts the source .xlsx → clean JSON
└── data/
    ├── dictionary.json # 12,954 parsed entries (portable)
    └── words.js        # same data as window.DICTIONARY (for file:// loading)
```

## 🔧 Regenerating the data

If you update the source spreadsheet, re-run the parser:

```bash
python3 parse.py --write          # rebuild data/dictionary.json
# then rebuild the browser data file:
python3 -c "import json;d=json.load(open('data/dictionary.json',encoding='utf-8'));open('data/words.js','w',encoding='utf-8').write('window.DICTIONARY='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';')"
```

Each entry is parsed into six fields:
`kurmanji`, `turkish`, `english`, `phonetic`, `example`, `exampleTr`.

The parser cleanly recovers all 12,954 dictionary entries and drops 21 non-entry rows
(stray notes that were in the original file).

---

Made with ☀️ for learning Kurmancî.
