# Publish to the internet with Render

## 1. Put the project on GitHub

Create an empty GitHub repository. In this project folder, run:

```powershell
git init
git add .
git commit -m "Initial Long Island school jobs app"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPOSITORY.git
git push -u origin main
```

GitHub may ask you to sign in. Do not commit passwords, tokens, or `.env` files.

## 2. Create the Render service

1. Sign in at https://dashboard.render.com.
2. Select **New → Blueprint**.
3. Connect the GitHub repository.
4. Render will detect `render.yaml`.
5. Review the service and deploy it.

The included Blueprint uses Render's free web-service plan for an initial public preview. You can upgrade later if startup delays or free-tier limits become a problem.

The production start command refreshes the public OLAS vacancy details before starting the web server. The first deployment can therefore take around a minute.

## 3. Open and verify it

Render provides an address similar to:

`https://long-island-school-jobs.onrender.com`

Check these endpoints:

- `/api/health` should return `{"ok":true}`.
- `/api/stats` should report `"demoMode":false` and a nonzero live-job count.

## 4. Add a custom domain later

In the Render service, open **Settings → Custom Domains** and follow the DNS instructions. Render provides HTTPS automatically.

## Production limitations

This first deployment refreshes jobs whenever the service starts. It does not yet run a timed crawl while continuously running. Before marketing the site as comprehensive, add a database and a scheduled ingestion worker, complete private-school coverage, and finish adapters for non-OLAS hiring systems.
