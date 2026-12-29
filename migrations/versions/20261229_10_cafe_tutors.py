"""Temporary Cafe Lingua tutor coordination."""
from alembic import op
import sqlalchemy as sa

revision = "20261229_10"
down_revision = "20261229_09"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("posts", sa.Column("tutor_limit", sa.Integer(), nullable=False, server_default="0"))
    op.create_table(
        "cafe_tutors",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("post_id", sa.Integer(), sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("language", sa.String(64), nullable=False),
        sa.Column("confirmed", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("post_id", "email", name="uq_cafe_tutor_email"),
    )


def downgrade():
    op.drop_table("cafe_tutors")
    op.drop_column("posts", "tutor_limit")
