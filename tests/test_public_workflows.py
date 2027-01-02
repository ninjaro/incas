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


def test_recipe_keys_do_not_enable_layout_changes(client, app):
    for scope in ("recipe_book", "theme_review", "theme_force"):
        payload = unlock(client, app, "test-" + scope, [scope])
        assert payload["capabilities"] == ["recipe_book"]
    for path in ("theme-votes", "theme-forces"):
        assert client.post("/api/v1/admin/" + path, json={}, headers=API_HEADERS).status_code == 404
    assert client.get("/api/v1/admin/theme-audit").status_code == 404


def test_all_21_drafts_are_editable_and_search_includes_later_pages(client, app):
    unlock(client, app, "writer", ["posts"])
    url = "/api/v1/admin/posts"
    for i in range(21):
        response = client.post(url, json={"title": f"PageTest {i}", "status": "draft"}, headers=API_HEADERS)
        assert response.status_code == 201
    params = {"q": "pagetest", "status": "draft"}
    first = client.get(url, query_string=params).get_json()
    last = client.get(url, query_string={**params, "page": 2}).get_json()
    assert first["pages"] == 2 and len(first["items"]) == 20
    assert len(last["items"]) == 1
    draft = last["items"][0]
    assert draft["id"] not in {post["id"] for post in first["items"]}
    edit = url + "/" + str(draft["id"])
    assert client.put(edit, json={"title": "Changed 21st"}, headers=API_HEADERS).status_code == 200
    assert client.get(url, query_string={"q": "Changed 21st"}).get_json()["items"][0]["id"] == draft["id"]
    assert client.get(url, query_string={**params, "upcoming": "1"}).get_json()["total"] == 0


def test_cafe_template_produces_a_private_draft_with_closed_signup(client, app):
    unlock(client, app, "writer", ["posts"])
    template = client.post("/api/v1/admin/post-templates", headers=API_HEADERS, json={
        "name": "Language tables", "eventKind": "cafe_lingua", "titlePattern": "Cafe",
    }).get_json()
    draft = client.post("/api/v1/admin/posts/from-template", headers=API_HEADERS,
                        json={"templateId": template["id"]}).get_json()
    assert draft["storedStatus"] == "draft" and draft["tutorLimit"] == 0
    assert not draft["startsAt"] and not draft["durationMinutes"] and not draft["venue"]
    assert "templateSocialSettings" in draft


def test_queue_bounds_and_meal_details_for_authorized_users_only(client, app):
    unlock(client, app, "organizer", ["posts"])
    post = client.post("/api/v1/admin/posts", headers=API_HEADERS, json={
        "title": "Breakfast", "startsAt": "2031-02-01T09:00:00Z", "status": "published",
        "eventKind": "breakfast", "durationMinutes": 180,
    }).get_json()
    response = client.post(f"/api/v1/public/events/{post['slug']}/registrations", headers=API_HEADERS, json={
        "firstName": "Test", "lastName": "Visitor", "email": "visitor@example.org",
        "occupation": "student", "dietPreference": "vegan", "comment": "Test note",
    })
    assert response.status_code == 201
    url = f"/api/v1/admin/events/{post['id']}/registrations"
    unlock(client, app, "door", ["event_registrations_checkin"])
    queue = client.get(url, query_string={"q": "Visitor"}).get_json()
    assert queue["event"]["endsAt"] == "2031-02-01T12:00:00Z"
    assert queue["items"][0]["name"] == "Test Visitor"
    assert not {"dietPreference", "email", "comment"}.intersection(queue["items"][0])
    unlock(client, app, "private", ["event_registrations_private"])
    item = client.get(url).get_json()["items"][0]
    assert item["dietPreference"] == "vegan" and item["comment"] == "Test note"
