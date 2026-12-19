# Saathi

AI study companion for visually impaired and hard-of-hearing Indian school students. Photograph a textbook page or diagram and Saathi explains it aloud in English, Hindi or Marathi, answers voice follow-up questions, and captions lectures live.

Specs, research and the AI & Development Log are in [`specs/`](specs/).

## Run locally

```bash
npm install
# put ANTHROPIC_API_KEY=... in .env.local (never commit it)
npm run dev
```

Optional env: `AI_PROVIDER=gemini` with `GEMINI_API_KEY` for the free-tier fallback; `CLAUDE_MODEL` to override the default `claude-sonnet-5-5`.
