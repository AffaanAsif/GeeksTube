from app.extract import count_worked, parse_timestamp, video_from_url, videos_in_text


def test_parse_timestamp():
    assert parse_timestamp("90") == 90
    assert parse_timestamp("1m30s") == 90
    assert parse_timestamp("1h2m3s") == 3723
    assert parse_timestamp("1:02:03") == 3723
    assert parse_timestamp("4:05") == 245
    assert parse_timestamp("abc") is None
    assert parse_timestamp(None) is None


def test_video_from_url_variants():
    assert video_from_url("https://www.youtube.com/watch?v=abcdefghijk") == ("abcdefghijk", None)
    assert video_from_url("https://youtu.be/abcdefghijk?t=200") == ("abcdefghijk", 200)
    assert video_from_url("https://www.youtube.com/watch?v=abcdefghijk&t=3m20s") == ("abcdefghijk", 200)
    assert video_from_url("https://m.youtube.com/watch?v=abcdefghijk&start=45") == ("abcdefghijk", 45)
    assert video_from_url("https://www.youtube.com/embed/abcdefghijk") == ("abcdefghijk", None)
    assert video_from_url("https://example.com/watch?v=abcdefghijk") is None
    assert video_from_url("https://www.youtube.com/watch?v=short") is None


def test_videos_in_text_html_and_plain():
    text = 'See <a href="https://youtu.be/abcdefghijk?t=90">this</a> and https://www.youtube.com/watch?v=ZZZZZZZZZZZ.'
    found = dict(videos_in_text(text))
    assert found == {"abcdefghijk": 90, "ZZZZZZZZZZZ": None}


def test_count_worked():
    assert count_worked(["this worked for me", "nope", "Thank you so much!", "fixed it"]) == 3
