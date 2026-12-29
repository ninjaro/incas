from io import BytesIO

from flask import jsonify, request, send_file
from werkzeug.utils import secure_filename

from app.api import api_bp, api_error, require_capability, validation_error
from app.datetime_utils import serialize_utc
from app.models import MeetingMinute, db
from app.sanitize import sanitize_rich_html


def serialize(item):
    return {
        "id": item.id, "title": item.title, "html": item.html,
        "updatedAt": serialize_utc(item.updated_at),
        "attachment": f"/api/v1/admin/minutes/{item.id}/attachment" if item.attachment_name else None,
    }


@api_bp.get("/admin/minutes")
@require_capability("minutes")
def minutes_list():
    items = MeetingMinute.query.order_by(MeetingMinute.updated_at.desc()).all()
    return jsonify([serialize(item) for item in items])


@api_bp.post("/admin/minutes")
@api_bp.post("/admin/minutes/<int:item_id>")
@require_capability("minutes")
def minutes_save(item_id=None):
    item = MeetingMinute() if item_id is None else db.session.get(MeetingMinute, item_id)
    if item is None:
        return api_error("not_found", "Minutes not found.", 404)
    title = request.form.get("title", "").strip()
    html = request.form.get("html", "")
    if not title or len(title) > 200 or len(html) > 100000:
        return validation_error({"title": "Check title and document length."})
    attachment = request.files.get("attachment")
    if attachment:
        name = secure_filename(attachment.filename)
        data = attachment.read(2 * 1024 * 1024 + 1)
        if not name.lower().endswith(".pdf") or not data.startswith(b"%PDF-") or len(data) > 2 * 1024 * 1024:
            return validation_error({"attachment": "Only PDF up to 2 MiB."})
        item.attachment_name = name[-255:]
        item.attachment = data
    item.title = title
    item.html = sanitize_rich_html(html)
    db.session.add(item)
    db.session.commit()
    return jsonify(serialize(item))


@api_bp.get("/admin/minutes/<int:item_id>/attachment")
@require_capability("minutes")
def minutes_attachment(item_id):
    item = db.session.get(MeetingMinute, item_id)
    if not item or not item.attachment_name:
        return api_error("not_found", "No attachment.", 404)
    return send_file(BytesIO(item.attachment), mimetype="application/pdf",
                     as_attachment=True, download_name=item.attachment_name)
