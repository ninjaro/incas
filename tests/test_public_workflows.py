from datetime import datetime
from io import BytesIO

from conftest import API_HEADERS, unlock
from app.models import Post, db


def test_recipe_book_requires_review_permission(app, client, tmp_path):
    index = tmp_path / "index.html"
    index.write_text('<html><body><div id="root"></div></body></html>', encoding="utf-8")
    app.config.update(REACT_PRIMARY_FRONTEND=True, SPA_INDEX_PATH=str(index))
    assert client.get("/admin/food").status_code == 403
    unlock(client, app, "writer", ["minutes"])
    assert client.get("/admin/food/").status_code == 403
    unlock(client, app, "review", ["theme_review"])
    assert client.get("/admin/food").status_code == 200


def test_private_minutes_and_attachment(app, client):
    url = "/api/v1/admin/minutes"
    for path in ["/wiki", "/admin/minutes", url, url + "/1/attachment"]:
        assert client.get(path).status_code == 403
    assert client.post(url, headers=API_HEADERS).status_code == 403
    unlock(client, app, "writer", ["minutes"])
    result = client.post(url, headers=API_HEADERS, data={
        "title": "Decisions", "html": "<p>Open</p><script>bad()</script>",
        "attachment": (BytesIO(b"%PDF-1.4"), "minutes.pdf"),
    }).get_json()
    assert result["html"] == "<p>Open</p>"
    second = app.test_client()
    assert second.get(result["attachment"]).status_code == 403
    unlock(second, app, "reader", ["minutes"])
    assert second.get(url).get_json() == [result]
    pdf = second.get(result["attachment"])
    assert pdf.data == b"%PDF-1.4"
    assert pdf.headers["Cache-Control"] == "no-store"
    assert client.post(url + "/" + str(result["id"]), headers=API_HEADERS,
                       data={"title": "Updated", "html": "New"}).status_code == 200
    assert second.get(url).get_json()[0]["title"] == "Updated"


def test_overview_refresh_keeps_pins_and_berlin_month(app, client):
    url = "/api/v1/admin/posts/monthly-overview"
    assert client.post(url, headers=API_HEADERS).status_code == 403
    unlock(client, app, "editor", ["posts"])
    with app.app_context():
        db.session.add_all([
            Post(slug="pinned", title="Separate", is_pinned=True, body="Text"),
            Post(slug="midnight", title="First", body="Text", starts_at=datetime(2031, 6, 30, 22, 30)),
            Post(slug="aug", title="Excluded", body="Text", starts_at=datetime(2031, 7, 31, 22, 30)),
        ])
        db.session.commit()
    first = client.post(url, headers=API_HEADERS, json={"month": "2031-07"}).get_json()
    assert "00:30 First" in first["body"] and "Excluded" not in first["body"]
    with app.app_context():
        Post.query.filter_by(slug="midnight").first().title = "Changed"
        db.session.commit()
    second = client.post(url, headers=API_HEADERS, json={"month": "2031-07"}).get_json()
    assert second["id"] == first["id"] and second["isPinned"]
    assert "Changed" in second["body"] and "Last refreshed" in second["body"]
    with app.app_context():
        assert Post.query.filter_by(slug="pinned").first().is_pinned


def test_tutor_dates_limits_and_retention(app, client):
    from app.models import CafeTutor
    from app.retention import purge_expired_personal_data

    with app.app_context():
        for day in (7, 14):
            db.session.add(Post(slug=f"cafe-{day}", title="Cafe", body="Text", event_kind="cafe_lingua",
                                starts_at=datetime(2031, 1, day, 19), duration_minutes=120, tutor_limit=1))
        db.session.commit()

    url = "/api/v1/public/cafe/cafe-7/tutors"
    admin = "/api/v1/admin/cafe/tutors"
    assert client.get(admin).status_code == 403
    form = {"email": "tutor@example.org", "language": "Dutch", "fluent": False}
    assert client.post(url, headers=API_HEADERS, json=form).status_code == 422
    form["fluent"] = True
    assert client.post(url, headers=API_HEADERS, json=form).status_code == 200
    assert client.post(url, headers=API_HEADERS, json={**form, "email": "two@example.org"}).status_code == 200
    assert client.get(url).get_json() == {"open": True, "languages": []}
    unlock(client, app, "tutors", ["cafe_tutors"])
    dates = {d["slug"]: d for d in client.get(admin).get_json()}
    assert not dates["cafe-14"]["tutors"]
    first, second = dates["cafe-7"]["tutors"]
    action = "/api/v1/admin/cafe/cafe-7/tutors/"
    for tutor, code in [(first, 200), (second, 409)]:
        assert client.post(action + str(tutor["id"]), headers=API_HEADERS, json={"confirmed": True}).status_code == code
    assert client.get(url).get_json() == {"open": False, "languages": ["Dutch"]}
    assert client.post(url, headers=API_HEADERS, json=form).status_code == 409
    assert client.get(url.replace("-7", "-14")).get_json()["open"]
    with app.app_context():
        assert purge_expired_personal_data(datetime(2031, 1, 7, 21))["cafe_tutors"] == 2
        db.session.commit()
        assert CafeTutor.query.count() == 0


def test_public_variants_survive_new_sessions_but_votes_do_not_publish(app, client):
    config = "/api/v1/public/config"
    vote = "/api/v1/admin/theme-votes"
    force = "/api/v1/admin/theme-forces"
    unlock(client, app, "review", ["theme_review"])
    before = client.get(config).get_json()["themes"]
    choices = {"landing": "portal", "team": "spotlight", "admin_dashboard": "compact",
               "language_tandem": "classic", "calendar": "public-grid"}
    for page, theme in choices.items():
        payload = {"page": page, "theme": theme}
        assert client.post(vote, json=payload, headers=API_HEADERS).status_code == 200
        assert client.post(force, json=payload, headers=API_HEADERS).status_code == 403
    assert app.test_client().get(config).get_json()["themes"] == before
    unlock(client, app, "publish", ["theme_force"])
    for url in (vote, force):
        assert client.post(url, json={"page": "calendar", "theme": "mini"}, headers=API_HEADERS).status_code == 422
    for page, theme in choices.items():
        assert client.post(force, json={"page": page, "theme": theme}, headers=API_HEADERS).status_code == 200
    assert app.test_client().get(config).get_json()["themes"] == choices
