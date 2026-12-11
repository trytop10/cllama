# Chrome Web Store screenshots

Seven store slides, 1280 × 800 (24-bit RGB, no alpha), English UI, in upload order:

| # | File | What it shows |
|---|------|---------------|
| 1 | `01-insight-sidebar.png` | Hero: the article being read with the Deep Insight panel next to it |
| 2 | `02-chat-with-page.png` | Chat grounded in the current page, with the token line under each answer |
| 3 | `03-compare-scenes.png` | A Compare scene: two characters answer the same question |
| 4 | `04-insight-recipes.png` | An insight card produced by a recipe, with the recipe chips on top |
| 5 | `05-your-models.png` | Settings → API providers: OpenAI, Claude, Gemini, Ollama side by side |
| 6 | `06-skills.png` | Settings → Skills: instructions plus the tools each Skill may use |
| 7 | `07-scenes.png` | Settings → Scenario management: scenes, their modes and roundtable variants |

## How they are produced

`tools/store-screens.mjs` drives a real Chromium instance with the unpacked
extension loaded, seeds `chrome.storage.local` with demo data, screenshots the
actual sidebar / settings views, and composes them into slides. Nothing is
mocked: every pixel of the panel comes from the built extension.

```bash
node tools/store-screens.mjs all       # capture + compose + write doc/store
node tools/store-screens.mjs capture   # panel + article screenshots only
node tools/store-screens.mjs compose   # slides from the existing panels
node tools/store-screens.mjs finalize  # 2x slides → 1280x800 into doc/store
```

Requirements:

- Chromium/Chrome with extension support. Set `CHROME_PATH` if the default
  (`~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`) is wrong.
- The UI language must resolve to English; the script fails loudly otherwise
  (`--lang=en-US` plus `LANG`/`LC_ALL`/`LANGUAGE=en_US.UTF-8`).
- Python 3 with Pillow for the final downscale.

Intermediate files live in `/tmp/store-shots` (`panel-*.png` at 2x, `article.png`,
`composed/*.png` at 2560 × 1600). Re-run `capture` after changing the UI — the
slides embed the panels by path, so `compose` always picks up the latest ones.

Demo data (models, scenes, characters, conversations, recipes, skills) is
defined at the top of `tools/store-screens.mjs`; the article behind the hero is
`tools/store-screens/article.html`.

Same rule as `help/screens/`: screenshots are English even for other locales,
and they must be retaken when the corresponding UI changes.
