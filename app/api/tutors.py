from flask import jsonify
from sqlalchemy.exc import IntegrityError

from app.api import api_bp, api_error, get_json_body, rate_limited, require_capability, validation_error
from app.api.forms import _email_is_valid
from app.datetime_utils import serialize_utc
from app.models import CafeTutor, Post, db


def occurrence(slug, *, lock=False):
    query = Post.query.filter_by(slug=slug, event_kind="cafe_lingua")
    item = (query.with_for_update() if lock else query).first()
    return item if item and item.is_event and item.is_live else None


def confirmed(post):
    return CafeTutor.query.filter_by(post_id=post.id, confirmed=True)


@api_bp.get("/public/cafe/<slug>/tutors")
def tutor_languages(slug):
    post = occurrence(slug)
    if not post:
        return api_error("not_found", "Event unavailable.", 404)
    tutors = confirmed(post).all()
    languages = {t.language.casefold(): t.language for t in tutors}
    return jsonify({"languages": sorted(languages.values()), "open": len(tutors) < post.tutor_limit})


@api_bp.post("/public/cafe/<slug>/tutors")
@rate_limited("cafe.apply", limit=20)
def tutor_apply(slug):
    body = get_json_body()
    email = body.get("email")
    language = body.get("language")
    errors = {}
    if not isinstance(email, str) or len(email) > 254 or not _email_is_valid(email.strip()):
        errors["email"] = "Enter a valid address."
    if not isinstance(language, str) or len(language) > 64 or not language.strip() or "@" in language:
        errors["language"] = "Enter a language."
    if body.get("fluent") is not True:
        errors["fluent"] = "Confirm native or fluent proficiency."
    if errors:
        return validation_error(errors)
    post = occurrence(slug, lock=True)
    if not post or confirmed(post).count() >= post.tutor_limit:
        return api_error("closed", "Tutor applications closed.", 409)
    db.session.add(CafeTutor(post_id=post.id, email=email.strip().lower(),
                             language=" ".join(language.split())))
    try:
        db.session.commit()
    except IntegrityError:
        # Keep duplicate and first submissions indistinguishable to visitors.
        db.session.rollback()
    return jsonify({"accepted": True})


@api_bp.get("/admin/cafe/tutors")
@require_capability("cafe_tutors")
def tutor_dates():
    dates = []
    for post in Post.query.filter_by(event_kind="cafe_lingua").order_by(Post.starts_at):
        if not post.is_event or not post.is_live:
            continue
        tutors = CafeTutor.query.filter_by(post_id=post.id).order_by(CafeTutor.id).all()
        dates.append({
            "slug": post.slug, "startsAt": serialize_utc(post.starts_at), "limit": post.tutor_limit,
            "tutors": [{"id": t.id, "language": t.language, "email": t.email,
                        "confirmed": t.confirmed} for t in tutors],
        })
    return jsonify(dates)


@api_bp.post("/admin/cafe/<slug>/tutors/<int:tutor_id>")
@require_capability("cafe_tutors")
def confirm_tutor(slug, tutor_id):
    post = occurrence(slug, lock=True)
    tutor = post and CafeTutor.query.filter_by(post_id=post.id, id=tutor_id).first()
    if not tutor:
        return api_error("not_found", "Tutor unavailable.", 404)
    value = get_json_body().get("confirmed")
    if not isinstance(value, bool):
        return validation_error({"confirmed": "Expected a boolean."})
    if value and not tutor.confirmed and confirmed(post).count() >= post.tutor_limit:
        return api_error("closed", "No tutor places left.", 409)
    tutor.confirmed = value
    db.session.commit()
    return jsonify({"confirmed": value})
