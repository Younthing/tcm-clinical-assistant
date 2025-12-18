<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1jDOyww6dWOuhs95wG3RYEg6uLBV5gR1g

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `pnpm install` (or `npm install`)
2. Configure the model in `.env.local`:
   - Gemini: `AI_MODEL=google-genai:gemini-2.5-flash-lite` + `GOOGLE_API_KEY`
   - OpenAI/DeepSeek proxy: `AI_MODEL=openai:...` + `OPENAI_API_KEY` + `OPENAI_BASE_URL`
   - Anthropic: `AI_MODEL=anthropic:...` + `ANTHROPIC_API_KEY` (optional `ANTHROPIC_BASE_URL`)

   Notes:
   - API keys will be bundled into the browser app; use a backend/proxy for production.
3. Run the app:
   `pnpm dev`
