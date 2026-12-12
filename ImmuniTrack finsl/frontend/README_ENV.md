Frontend environment guidance

What changed
- Two secret values were removed from frontend/.env and replaced with comments to avoid exposing them in the client bundle:
  - VITE_MONGO_PASSWORD (removed)
  - VITE_TWILIO_AUTH_TOKEN (removed)

Why
- Anything prefixed with VITE_ is bundled into the client and is publicly visible. Secrets (database passwords, Twilio auth tokens, private API keys, connection URIs) must never be placed in frontend environment files.

Where to keep secrets
- Keep all sensitive values in the backend environment file located at the project root: C:\Users\Lenovo\Desktop\ImmuniTrack\env.txt (or a backend-only .env file).
- The backend Python script (sms_sender.py / your Mongo code) should read secrets from that file and perform secret operations server-side.

How the frontend should access configuration
- Build-time (Vite): non-sensitive, public values may be placed in frontend/.env and must be prefixed with VITE_ (for example VITE_API_BASE_URL). Use import.meta.env.VITE_YOUR_KEY in the frontend code.
- Runtime: if you need runtime-only configuration, expose a small backend endpoint that returns non-secret values and fetch them from the frontend at startup.

Recommended local setup
1. Keep secrets in env.txt at the project root. Do NOT copy them into frontend/.env.
2. Start the backend from the project root so it can read env.txt (example):
   - Open a terminal at C:\Users\Lenovo\Desktop\ImmuniTrack
   - Run your Python backend (example): python sms_sender.py
   (Adjust if your backend uses a different entrypoint or requires arguments.)
3. Start the frontend from the frontend folder:
   - cd C:\Users\Lenovo\Desktop\ImmuniTrack\frontend
   - npm run dev   (or pnpm dev / yarn dev depending on your setup)
4. The frontend should call the backend API for any actions that require secret access (sending SMS, DB writes, etc.).

Sample frontend/.env (non-secret placeholders)
# Only non-secret public values here
VITE_API_BASE_URL=http://localhost:5000
VITE_TWILIO_FROM_NUMBER=+10000000000

Security notes
- Rotate any credentials that were exposed in the client before (e.g., Twilio auth tokens, database passwords). Treat exposed keys as compromised.
- Add frontend/.env to .gitignore if it contains any sensitive or environment-specific values you don't want in source control.

If you'd like
- I can create a frontend/.env.example with only the safe placeholders.
- I can add a small README or script at project root to show how to start the backend with env.txt.

