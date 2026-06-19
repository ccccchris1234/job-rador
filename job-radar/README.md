# Job Radar

A personal internship and co-op discovery dashboard built for a University of Waterloo Statistics and Actuarial Science student.

## Version 1 features

- Responsive job dashboard
- Demo job records
- Search and category/status filters
- Match scores and explanations
- Manual job entry
- Application pipeline
- Statuses from New through Offer or Closed
- Application notes and dates
- Editable target term, duration, priority categories, and minimum score
- Browser-based persistence using `localStorage`

## Important version 1 limitation

The data is stored only in the current browser. It does not yet synchronize between devices. Version 2 will add a hosted database and authentication.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Check the production build

```bash
npm run lint
npm run build
```

## Deploy with GitHub and Vercel

1. Create a new empty GitHub repository.
2. Upload every file and folder from this project.
3. Sign in to Vercel with GitHub.
4. Select **Add New > Project**.
5. Import the GitHub repository.
6. Keep the detected Next.js settings and select **Deploy**.

Every later change pushed to the main GitHub branch will trigger a new deployment.

## Planned next stage

- Supabase database
- Private sign-in
- Public company-career-page collectors
- Daily scheduled refresh
- Duplicate detection
- New-job notifications
