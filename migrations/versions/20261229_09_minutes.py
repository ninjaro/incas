"""Private meeting minutes and optional attachments."""
from alembic import op
import sqlalchemy as sa

revision = "20261229_09"
down_revision = "20260910_08"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "meeting_minutes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("html", sa.Text(), nullable=False),
        sa.Column("attachment_name", sa.String(255)),
        sa.Column("attachment", sa.LargeBinary()),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )


def downgrade():
    op.drop_table("meeting_minutes")
