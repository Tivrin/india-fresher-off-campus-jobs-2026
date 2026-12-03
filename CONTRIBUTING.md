# Contributing to India Fresher, Off-Campus & Internship Jobs (2026)

Thanks for helping keep India's freshest off-campus and internship job board accurate and high-signal!

## How Listings Work

Listings in `README.md` and `data/jobs.json` are regenerated daily by [`scripts/update_jobs.mjs`](scripts/update_jobs.mjs) from live verified employer career portals indexed on [Tivrin](https://tivrin.com).

## Ways to Contribute

1. **Report expired, duplicate, or noisy listings**: Open an issue with the employer and role title so we can refine the automated curation filters in `scripts/update_jobs.mjs`.
2. **Suggest a verified company career portal or off-campus drive**: Open an issue with the official employer career page URL (third-party agencies, paid training scams, or unverified forms are excluded).
3. **Improve the updater script**: Pull requests improving category accuracy, salary parsing, or Markdown formatting in `scripts/update_jobs.mjs` are always welcome.

## Local Testing

Requires Node.js 20+:

```bash
node scripts/update_jobs.mjs
```

## Contact

Questions or partnership requests: [team@tivrin.com](mailto:team@tivrin.com) · [support@tivrin.com](mailto:support@tivrin.com)
