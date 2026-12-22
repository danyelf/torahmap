/* Visits that searched, and of them those that switched overlay between their first and last search. Judged by each visit's first and last overlay switch, so a visit whose only switch in between has others outside the two searches is missed. */
SELECT SUM(w) AS visits_that_searched,
  sumIf(w, (first_switch > first_search AND first_switch < last_search)
    OR (last_switch > first_search AND last_switch < last_search)) AS searched_switched_searched
FROM (
  SELECT index1 AS visit,
    min(if(blob1 = 'search_execute', double20 /* AS sequence */, 1000000.0)) AS first_search,
    max(if(blob1 = 'search_execute', double20 /* AS sequence */, 0.0)) AS last_search,
    min(if(blob1 = 'overlay_switch', double20 /* AS sequence */, 1000000.0)) AS first_switch,
    max(if(blob1 = 'overlay_switch', double20 /* AS sequence */, 0.0)) AS last_switch,
    countIf(blob1 = 'search_execute') AS searches,
    max(_sample_interval) AS w
  FROM torahmap_events
  WHERE blob1 IN ('search_execute', 'overlay_switch') AND {{SITE}}
  GROUP BY visit
)
WHERE searches > 0
