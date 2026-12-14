# Skyline Weather Demo

Task 7 is a public, interactive weather demo with a demo-only sign-in screen. The sign-in form is visual only: entries are not checked, stored, or sent, and visitors can continue without signing in. No account or OAuth setup is required. It loads current conditions and a five-day forecast from Open-Meteo and can optionally generate weather-aware activity ideas and safety precautions using Groq or OpenAI.

## Run locally

From this folder:

```powershell
npm install
$env:PORT = "3007"
npm start
```

Open [http://localhost:3007](http://localhost:3007). The dashboard loads Tokyo automatically. Type any city or place name to search worldwide locations; choose a matching result to get the forecast for that exact place, including when multiple cities share a name. The featured city shortcuts are just quick examples.

## AI idea generator

The weather service is public and does not require credentials. For fast AI-generated suggestions and weather safety precautions, configure a Groq API key. The AI receives the selected location's current conditions, wind speed, five-day forecast, and optional preference. If both provider keys are set, Groq is used; OpenAI remains an optional fallback provider. Without either key, the endpoint returns clearly labeled weather-based suggestions and precautionary tips:

```powershell
Copy-Item .env.example .env
# Put your Groq API key in GROQ_API_KEY in .env.
npm start
```

Get a key from [GroqCloud](https://console.groq.com/keys). Restart the server after changing `.env`. For hosting, set `GROQ_API_KEY` and optionally `GROQ_MODEL` in the hosting provider's server-side environment settings. The default model is `llama-3.1-8b-instant`; see [Groq's current model list](https://console.groq.com/docs/models) for available models. Never put the key in browser code or commit `.env`; `.gitignore` excludes it. Provider usage limits and pricing may apply.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/locations?q=...` | Search worldwide locations and return up to 10 matching places |
| `GET` | `/api/weather?city=...` | Return current conditions and a five-day forecast by city name or selected coordinates |
| `POST` | `/api/ideas` | Generate three weather-aware suggestions and three weather safety precautions (Groq/OpenAI when configured; weather-based otherwise) |
| `GET` | `/healthz` | Service health check |

Location search is limited to 60 requests per IP per 15 minutes, weather requests to 30, and AI requests to five. Inputs and upstream responses are validated, external calls have timeouts, and provider/network failures return clear JSON errors. The API key is used only by the server.

## Deploy online with Render

The included `render.yaml` defines a public Node web service with a health check and production mode. To publish it:

1. Push this project to a Git provider connected to your Render account.
2. In Render, choose **New → Blueprint** and connect the repository.
3. Set **Blueprint Path** to `task 7/render.yaml` so this Blueprint deploys only Task 7.
4. Add your Groq key as the secret `GROQ_API_KEY` when prompted (or in the service's Environment settings), then deploy.
5. Open the public `onrender.com` URL Render assigns to the service.

The app remains usable without an AI key; it then returns labeled weather-based suggestions and safety precautions. Keep provider keys in Render's server-side environment settings, never in the browser or a committed file. Free web services may spin down after inactivity, so the first visit after a quiet period can take longer. For other Node hosts, use `npm install` and `npm start`, expose the host-provided `PORT`, and set `NODE_ENV=production`.
