# Phase 4: search query performance

13 December 2026 · Migration `20261213131858_phase4_search_indexes`

The development database has three listings, so PostgreSQL would always choose a
sequential scan. To measure the indexes honestly, each run inserted 30,000 temporary
`PUBLISHED` rows into `Listing` inside a transaction, ran `ANALYZE`, captured
`EXPLAIN (ANALYZE, BUFFERS)`, and rolled the transaction back. The rows were spread
over five Pune localities (Baner, Aundh, Kothrud, Wakad, Kharadi), half buy and half
rent, with prices from ₹20,000 to ₹69,000.

Same database, same rows, same queries, before and after the migration.

## The main query

The query a seeker runs with a locality, a budget, a bedroom count and default sort:

```sql
SELECT id, title, price, "publishedAt"
FROM "Listing"
WHERE status = 'PUBLISHED'
  AND "transactionType" = 'RENT'
  AND "cityId" = (SELECT id FROM "City" WHERE slug = 'pune')
  AND "localityId" = (SELECT id FROM "Locality" WHERE slug = 'baner')
  AND bedrooms >= 2
  AND price <= 30000
ORDER BY "publishedAt" DESC
LIMIT 20;
```

### Before: 0.857 ms

```
Limit  (cost=24.58..193.70 rows=20 width=45) (actual time=0.079..0.772 rows=20 loops=1)
  Buffers: shared hit=54
  ->  Index Scan Backward using "Listing_status_publishedAt_idx" on "Listing"
        Index Cond: (status = 'PUBLISHED')
        Filter: ((bedrooms >= 2) AND (price <= 30000)
                 AND ("transactionType" = 'RENT') AND ("cityId" = $0)
                 AND ("localityId" = $1))
        Rows Removed by Filter: 891
        Buffers: shared hit=54
Execution Time: 0.857 ms
```

The existing `[status, publishedAt]` index gives the right order, but it knows nothing
about the city, the transaction or the locality. It walked 911 rows to find 20.

### After: 0.228 ms

```
Limit  (cost=24.70..167.70 rows=20 width=45) (actual time=0.069..0.177 rows=20 loops=1)
  Buffers: shared hit=44
  ->  Index Scan Backward using
        "Listing_status_transactionType_cityId_localityId_publishedA_idx" on "Listing"
        Index Cond: ((status = 'PUBLISHED') AND ("transactionType" = 'RENT')
                     AND ("cityId" = $0) AND ("localityId" = $1))
        Filter: ((bedrooms >= 2) AND (price <= 30000))
        Rows Removed by Filter: 72
        Buffers: shared hit=44
Execution Time: 0.228 ms
```

The new index supplies all four equality columns and the `publishedAt` order. The
planner walks 92 rows instead of 911, and 3.8× less time is spent. The numbers are
small because the table is in memory; the important part is the **Rows Removed by
Filter: 891 → 72**.

## Price low to high

```sql
... WHERE status = 'PUBLISHED' AND "transactionType" = 'RENT'
    AND "cityId" = (SELECT id FROM "City" WHERE slug = 'pune')
ORDER BY price ASC NULLS LAST, "publishedAt" DESC
LIMIT 20;
```

| | Plan | Time |
| --- | --- | --- |
| Before | Bitmap heap scan of 15,001 rent rows + top-N sort | **11.239 ms** |
| After | Index scan on `[status, transactionType, cityId, price]` + incremental sort | **1.558 ms** |

Before, PostgreSQL had to read 15,001 rows and sort them. After, the index is already in
price order, so the `LIMIT 20` stops after 601 rows. **7.2× faster.**

## Newest, no locality

```sql
... WHERE status = 'PUBLISHED' AND "transactionType" = 'RENT'
    AND "cityId" = (SELECT id FROM "City" WHERE slug = 'pune')
ORDER BY "publishedAt" DESC
LIMIT 20;
```

| | Plan | Time |
| --- | --- | --- |
| Before | Backward scan of `[status, publishedAt]`, filter type and city | 0.153 ms |
| After | Backward scan of `[status, transactionType, cityId, publishedAt]` | 0.146 ms |

This one was already fast because the old index supplied the order. The new index is
still better: the filter no longer discards rent/buy and other-city rows, which matters
as the table grows.

## Indexes added

```prisma
@@index([status, transactionType, cityId, publishedAt])
@@index([status, transactionType, cityId, localityId, publishedAt])
@@index([status, transactionType, cityId, price])
@@index([status, transactionType, areaUnit, areaValue])
```

- The first three start with the three filters every public list uses, so the optional
  locality or the chosen sort can follow without a separate sort step.
- The last one helps an area-only search, which compares values only inside one unit.
- Listing writes are rare (a person posts a property), so four read indexes are a good
  trade. They are not added to `Report`, `Lead` or other write-heavy tables.

The raw `psql` output is in `docs/phase-4-explain-before.txt` and
`docs/phase-4-explain-after.txt`.
