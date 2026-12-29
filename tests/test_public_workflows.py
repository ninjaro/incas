from datetime import datetime
from io import BytesIO

from conftest import API_HEADERS, unlock
from app.models import Post, db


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
