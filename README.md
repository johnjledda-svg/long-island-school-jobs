# Long Island School Jobs

A dependency-free MVP for discovering, normalizing, and searching jobs posted by public districts and private schools in Nassau and Suffolk counties.

## Run it

```powershell
npm start
```

Open `http://localhost:3000`. The repository includes demo records so the interface is useful before the first crawl.

To crawl enabled sources:

```powershell
npm run crawl
```

To register verified Long Island nonpublic OLAS employers and refresh both
public and private OLAS listings:

```bash
npm run crawl:olas
```

Refresh the authoritative public-district registry from NYSED:

```powershell
npm run sync:sources
```

The sync imports Nassau and Suffolk districts as `pending_verification`. It deliberately does not guess careers URLs. A source becomes crawlable only after its official employment page and platform have been verified.

## How coverage works

`data/sources.json` is the coverage registry. Every organization has a county, school type, careers URL, adapter, and enabled flag. The dashboard distinguishes indexed, failing, and pending sources; it never implies that an incomplete crawl is comprehensive.

Supported adapters:

- `jsonld`: reads `JobPosting` structured data from a careers page
- `links`: extracts likely job links from ordinary HTML
- `manual`: records the source but does not crawl it yet

Add organizations to `data/sources.json`, then run the crawler. Platform-specific adapters (OLAS, Frontline/AppliTrack, SchoolSpring, Indeed-hosted pages, etc.) should be added in `src/crawl.js`; honor robots.txt, site terms, and conservative request rates.

## API

- `GET /api/jobs?q=&county=&schoolType=&category=&remote=&page=&pageSize=`
- `GET /api/jobs/:id`
- `GET /api/sources`
- `GET /api/stats`
- `GET /api/health`

## Production roadmap

1. Verify careers URLs for the NYSED-synchronized public registry and import current nonpublic-school records.
2. Add adapters for the dominant applicant-tracking platforms and deduplicate syndicated postings.
3. Move JSON storage to PostgreSQL with full-text search and crawl leases.
4. Schedule crawls, preserve expiration history, alert on source failures, and add email alerts.
5. Deploy the API/UI behind HTTPS and add monitoring, backups, and an accessibility audit.

The geographical scope is Nassau and Suffolk counties. Queens and Brooklyn are physically on Long Island but are excluded from this product definition.
