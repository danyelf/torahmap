/* Visits, and those where a data file failed to load, by when the first failure came against the last visit_end: within a second (the reader was leaving), earlier (the reader stayed), later (the page was already hidden), or no visit_end to compare. no_map is a visit whose first file failed: the page starts sending visit_end only after that file. A visit whose only failures are 403s, probably a bot's, is counted in visits alone. */
SELECT SUM(w) AS visits,
  sumIf(w, failures > 0 AND last_end >= first_failure - 1 AND last_end <= first_failure + 1) AS leaving,
  sumIf(w, failures > 0 AND last_end > first_failure + 1) AS stayed,
  sumIf(w, failures > 0 AND last_end > 0 AND last_end < first_failure - 1) AS hidden,
  sumIf(w, failures > 0 AND last_end = 0 AND no_first_file = 0) AS no_end,
  sumIf(w, failures > 0 AND last_end = 0 AND no_first_file > 0) AS no_map
FROM (
  SELECT index1 AS visit,
    countIf(blob6 /* AS error_source */ = 'loadFiles' AND blob7 /* AS error_message */ NOT LIKE '%: 403') AS failures,
    countIf(blob6 /* AS error_source */ = 'main' AND blob7 /* AS error_message */ LIKE '%Could not load%') AS no_first_file,
    min(if(blob6 /* AS error_source */ = 'loadFiles' AND blob7 /* AS error_message */ NOT LIKE '%: 403',
      toUnixTimestamp(timestamp), 4000000000)) AS first_failure,
    max(if(blob1 = 'visit_end', toUnixTimestamp(timestamp), 0)) AS last_end,
    max(_sample_interval) AS w
  FROM torahmap_events
  WHERE blob1 IN ('page_view', 'visit_end', 'error') AND {{SITE}}
  GROUP BY visit
)
