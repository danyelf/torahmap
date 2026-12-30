/* Which of the welcome page's questions are opened. welcome-views.sql has how often it is seen. */
SELECT blob6 AS question, SUM(_sample_interval) AS opens
FROM torahmap_events
WHERE blob1 = 'question_open' AND {{SITE}}
GROUP BY question
ORDER BY opens DESC
