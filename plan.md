# Plan
1. 繁體中文h interface
2. Firstly allow a user to load a json/jsonl chunk of steam reviews with a "Import" button
3. Example json:
```json
{"recommendationid": "242754231", "author": {"steamid": "76561199237215678", "num_reviews": 3, "playtime_forever": 11620, "playtime_last_two_weeks": 0, "playtime_at_review": 11620, "last_played": 1780077401}, "language": "english", "review": "Possibly the best sequel i have played to any game, and the upcoming DLC of Sea of Sorrow has had me filled with more anticipation than more standalone games.", "timestamp_created": 1796045877, "timestamp_updated": 1796045877, "voted_up": true, "votes_up": 0, "votes_funny": 0, "weighted_vote_score": 0.5, "comment_count": 0, "steam_purchase": true, "received_for_free": false, "written_during_early_access": false, "primarily_steam_deck": false, "refunded": false}
```
4. Mainly display the the comment upright like how Steam would display it, one by one
5. On the bottom corners, show a "Previous item" and "Next item" button bind to keyboard Z and M
6. Between the comment and bottom bar is the labelling space, list the following as chips to select:
- 視覺效果（0: below average (lacks detail)/1: above average (detailed)）
- 音效（0: low quality/1: above average）
- 音樂（0: does not match the game atmosphere/1: immersive）
- 故事線（相關遊戲適用）（0: doesn't make sense/1: impressive turn of events or good writing or relatable）
- 效能（FPS）（0: below 60/1: above 60）
- 遊戲目標達成（搞笑、沈浸、恐怖等）（0: does not satisfy/1: satisifes goal）
- 玩家支援 (0: bad attitude/1: satisfactory)
- 操作手感 (0: janky/1: fluid)
- CP值 (0: bad/1: good)
7. Also a bar as a slider from 1 to 5 as rating to select
8. between the two buttons on the bottom bar, show a progress bar of how much data is labelled
9. Auto download (possibly via blob) every 10% completed

# Tech stack
1. Pure front end, HTML + JS + CSS

# Labelling procedure
1. Export a separate JSON label file with each row connected by comment_id, containing the binary labels and rating (1-5). To resume, import both the original data and this label file.
