/* Views of the welcome page, and the sites that sent them. */
SELECT blob6 AS referrer, SUM(_sample_interval) AS views
FROM torahmap_events
WHERE blob1 = 'welcome_view' AND {{SITE}}
GROUP BY referrer
ORDER BY views DESC
