/* Visits, and those where a data file failed to load, by when it first failed against the last visit_end: leaving, within a second; stayed, before it; hidden, after it; no_end, none to compare. no_map: the first file failed, and without it the page sends no visit_end. A 403, probably a bot's, is not counted as a failure. */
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
