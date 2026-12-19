# Saathi

AI study companion for visually impaired and hard-of-hearing Indian school students. Photograph a textbook page or diagram and Saathi explains it aloud in English, Hindi or Marathi, answers voice follow-up questions, and captions lectures live.

Specs, research and the AI & Development Log are in [`specs/`](specs/).

## Run locally

```bash
npm install
# copy .env.example to .env.local and set OPENROUTER_API_KEY (or AI_PROVIDER=groq + GROQ_API_KEY); never commit it
npm run dev
```

See `.env.example` for all variables (provider, model override, `MOCK_AI=1` for canned answers).
