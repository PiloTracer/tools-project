from __future__ import annotations

import json
import re
import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, EmailStr, Field, StringConstraints, field_validator, model_validator

from app.models.project_template import WorkflowColor

# --- Status constants (align with plan §4.1) ---

TASK_STATUSES: frozenset[str] = frozenset({"todo", "in_progress", "blocked", "done", "cancelled"})
TICKET_STATUSES: frozenset[str] = frozenset({"open", "in_progress", "waiting_customer", "resolved", "closed"})
MILESTONE_STATUSES: frozenset[str] = frozenset({"pending", "active", "blocked", "done", "cancelled"})
# Plan vocabulary (source markdown) → app task status (plan-sync SPEC R14).
PLAN_TASK_STATUS_MAP: dict[str, str] = {
    "pending": "todo",
    "done": "done",
    "blocked": "blocked",
    "deferred": "cancelled",
}
PLAN_STATE_VALUES: frozenset[str] = frozenset({"active", "obsolete"})
ACTIVITY_KINDS: frozenset[str] = frozenset({
    "comment", "status_change", "assignment", "attachment", "github_commit", "mention", "system", "transition",
})
# Historical client vocabulary. The project Activity composer shipped posting
# ``kind="note"`` while the API only stores the canonical ``comment`` kind; keep
# accepting the old value so already-deployed web bundles keep working.
ACTIVITY_KIND_ALIASES: dict[str, str] = {"note": "comment"}


def normalize_activity_kind(value: str) -> str:
    kind = value.strip().lower()
    return ACTIVITY_KIND_ALIASES.get(kind, kind)


class LocalLoginRequest(BaseModel):
    # Allow development/test domains (e.g. .test) that email-validator rejects.
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=1024)
    tenant_slug: str | None = Field(default=None, max_length=50)

    @field_validator("email")
    @classmethod
    def _validate_login_email(cls, v: str) -> str:
        value = v.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
            raise ValueError("Invalid email address")
        return value


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    # Multi-tenancy: when email matches multiple tenants, return 300 with choices.
    # The access_token field will be empty and choices will be populated.
    choices: list[TenantChoice] | None = None
    # Tenant binding of the authenticated user (None for a cross-tenant superuser)
    tenant_id: uuid.UUID | None = None
    tenant_slug: str | None = None
    # Tenant context this login resolved (subdomain / requested tenant_slug), if any —
    # lets the web client persist the selection for X-Tenant-Slug on later calls.
    request_tenant_slug: str | None = None


class TenantChoice(BaseModel):
    tenant_slug: str
    tenant_name: str


class MeResponse(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str | None
    avatar_url: str | None = None
    is_superuser: bool
    auth: str = "local"
    client_contact_id: uuid.UUID | None = None
    client_name: str | None = None
    tenant_id: uuid.UUID | None = None
    tenant_slug: str | None = None
    tenant_name: str | None = None
    ui_preferences: dict = Field(default_factory=dict)

    model_config = {"from_attributes": True}


class UiPreferencesUpdate(BaseModel):
    """Partial UI prefs. Omitted keys stay as they are."""

    crm_form_fields: dict[str, bool] | None = None
    saved_views: dict[str, dict] | None = None


class AdminUserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=1024)
    display_name: str | None = None
    is_superuser: bool = False
    tenant_slug: str | None = Field(default=None, max_length=50)


class AdminUserUpdate(BaseModel):
    password: str | None = Field(default=None, min_length=8, max_length=1024)
    display_name: str | None = None
    is_active: bool | None = None
    is_superuser: bool | None = None
    # Cross-tenant superuser only: bind the user to a tenant (or "" / null sentinel
    # handled in the router — empty string clears to cross-tenant for superusers).
    tenant_slug: str | None = Field(default=None, max_length=50)


class AdminUserOut(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str | None
    avatar_url: str | None = None
    auth_source: str = "local"
    is_active: bool
    is_superuser: bool
    tenant_id: uuid.UUID | None = None
    tenant_slug: str | None = None
    tenant_name: str | None = None
    memberships: list[UserMembershipOut] = Field(default_factory=list)
    client_contacts: list[UserClientContactOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class AdminUserListResponse(BaseModel):
    items: list[AdminUserOut]


class UserMembershipOut(BaseModel):
    project_id: uuid.UUID
    project_name: str
    role: str


class UserClientContactOut(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    role: str  # contact's descriptive role at the company
    email: str
    name: str


class AdminLinkContactRequest(BaseModel):
    client_contact_id: uuid.UUID


class AdminLinkableContactOut(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    name: str
    email: str
    role: str


class AdminAddToProjectRequest(BaseModel):
    project_id: uuid.UUID
    role: str = Field(min_length=2, max_length=20)


class AdminChangeProjectRoleRequest(BaseModel):
    role: str = Field(min_length=2, max_length=20)


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=8000)
    slug: str | None = Field(
        default=None,
        max_length=80,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    )
    template_key: str | None = Field(default=None, max_length=32)
    # Cross-tenant superuser: stamp the project into this tenant (overrides
    # X-Tenant-Slug / default when provided).
    tenant_slug: str | None = Field(default=None, max_length=50)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=8000)
    status: str | None = Field(
        default=None,
        pattern=r"^(active|archived)$",
    )
    # Cross-tenant superuser only: move the project to another tenant.
    tenant_slug: str | None = Field(default=None, max_length=50)
    project_key: str | None = Field(
        default=None,
        max_length=32,
        pattern=r"^[A-Za-z0-9_-]+$",
    )
    github_task_registry_enabled: bool | None = None
    auto_prefix_enabled: bool | None = None


class ProjectOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    owner_id: uuid.UUID
    status: str
    project_key: str | None
    github_task_registry_enabled: bool = False
    auto_prefix_enabled: bool = False
    template_key: str | None = None
    tenant_id: uuid.UUID | None = None
    tenant_slug: str | None = None
    tenant_name: str | None = None
    created_at: datetime
    updated_at: datetime
    membership_role: str | None = None
    health: ProjectHealth | None = None
    clients_summary: list[ClientSummary] | None = None

    model_config = {"from_attributes": True}


class ProjectHealth(BaseModel):
    open_tasks: int = 0
    open_tickets: int = 0
    oldest_open_ticket_days: int | None = None


class ClientPortalProjectOut(ProjectOut):
    can_view_tasks: bool
    can_view_tickets: bool
    can_create_tasks: bool


class ProjectListResponse(BaseModel):
    items: list[ProjectOut]


class BoardColumnOut(BaseModel):
    key: str
    label: str
    sort_order: int
    is_finished: bool
    color: WorkflowColor | None = None

    model_config = {"from_attributes": True}


class BoardColumnListResponse(BaseModel):
    items: list[BoardColumnOut]


TemplateLabel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
TemplateName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class TemplateColumnIn(BaseModel):
    label: TemplateLabel
    is_finished: bool = False
    color: WorkflowColor | None = None


class TemplateWorkTypeIn(BaseModel):
    name: TemplateName
    description: str | None = Field(default=None, max_length=8000)
    is_default: bool = False


class TemplateItemIn(BaseModel):
    title: TemplateName
    column_label: TemplateLabel
    work_type_name: TemplateName


class ProjectTemplateCreate(BaseModel):
    team: TemplateLabel
    name: TemplateName
    description: str | None = Field(default=None, max_length=8000)
    columns: list[TemplateColumnIn] = Field(min_length=1)
    work_types: list[TemplateWorkTypeIn] = Field(min_length=1)
    items: list[TemplateItemIn] = Field(default_factory=list)


class TemplateColumnOut(BaseModel):
    key: str
    label: str
    sort_order: int
    is_finished: bool
    color: WorkflowColor | None = None


class TemplateWorkTypeOut(BaseModel):
    key: str
    name: str
    description: str | None
    is_default: bool


class TemplateItemOut(BaseModel):
    title: str
    column_key: str
    work_type_key: str


class ProjectTemplateOut(BaseModel):
    id: uuid.UUID
    key: str
    name: str
    team: str | None
    description: str | None
    is_builtin: bool
    columns: list[TemplateColumnOut]
    work_types: list[TemplateWorkTypeOut]
    items: list[TemplateItemOut]


class ProjectTemplateListResponse(BaseModel):
    items: list[ProjectTemplateOut]


class ProjectMemberCreate(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    role: str = Field(min_length=2, max_length=20)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, v: str) -> str:
        value = v.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
            raise ValueError("Invalid email address")
        return value


class ProjectMemberPatch(BaseModel):
    role: str = Field(min_length=2, max_length=20)


class ProjectMemberOut(BaseModel):
    user_id: uuid.UUID
    email: str
    display_name: str | None
    role: str
    created_at: datetime


class ProjectMemberListResponse(BaseModel):
    items: list[ProjectMemberOut]


class ComponentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    key: str | None = Field(default=None, max_length=20, pattern=r"^[A-Za-z0-9_-]+$")
    description: str | None = Field(default=None, max_length=8000)
    lead_user_id: uuid.UUID | None = None


class ComponentPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    key: str | None = Field(default=None, max_length=20, pattern=r"^[A-Za-z0-9_-]+$")
    description: str | None = Field(default=None, max_length=8000)
    lead_user_id: uuid.UUID | None = None


class ComponentOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    key: str | None = None
    name: str
    description: str | None
    lead_user_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ComponentListResponse(BaseModel):
    items: list[ComponentOut]


class WorkTypeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    key: str | None = Field(
        default=None, max_length=32, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    )
    description: str | None = Field(default=None, max_length=8000)


class WorkTypePatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=8000)
    is_default: bool | None = None


class WorkTypeOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    key: str
    name: str
    description: str | None
    is_default: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WorkTypeListResponse(BaseModel):
    items: list[WorkTypeOut]


# --- Plan-sync: milestones (plan-sync SPEC §6) ---

class MilestoneCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    key: str | None = Field(default=None, max_length=32, pattern=r"^M\d+$")
    summary: str | None = Field(default=None, max_length=4000)
    description: str | None = Field(default=None, max_length=32000)
    status: str = Field(default="pending", max_length=40)
    sort_order: int = Field(default=0, ge=0, le=100000)
    start_at: datetime | None = None
    due_at: datetime | None = None

    @field_validator("status")
    @classmethod
    def _validate_status(cls, v: str) -> str:
        if v not in MILESTONE_STATUSES:
            raise ValueError(f"Invalid milestone status: {v}")
        return v


class MilestonePatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    key: str | None = Field(default=None, max_length=32, pattern=r"^M\d+$")
    summary: str | None = Field(default=None, max_length=4000)
    description: str | None = Field(default=None, max_length=32000)
    status: str | None = Field(default=None, max_length=40)
    sort_order: int | None = Field(default=None, ge=0, le=100000)
    start_at: datetime | None = None
    due_at: datetime | None = None

    @field_validator("status")
    @classmethod
    def _validate_status(cls, v: str | None) -> str | None:
        if v is not None and v not in MILESTONE_STATUSES:
            raise ValueError(f"Invalid milestone status: {v}")
        return v


class MilestoneOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    key: str | None = None
    name: str
    summary: str | None = None
    description: str | None = None
    status: str
    plan_state: str
    sort_order: int
    start_at: datetime | None = None
    due_at: datetime | None = None
    plan_ref: str | None = None
    created_at: datetime
    updated_at: datetime
    task_total: int = 0
    task_done: int = 0

    model_config = {"from_attributes": True}


class MilestoneListResponse(BaseModel):
    items: list[MilestoneOut]


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=32000)
    status: str = Field(default="todo", max_length=40)
    priority: str = Field(default="normal", max_length=20)
    component_id: uuid.UUID | None = None
    work_type_id: uuid.UUID | None = None
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None
    parent_task_id: uuid.UUID | None = None
    is_todo: bool = False
    recurrence: str | None = Field(default=None, max_length=16)


class TaskPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=32000)
    status: str | None = Field(default=None, max_length=40)
    priority: str | None = Field(default=None, max_length=20)
    component_id: uuid.UUID | None = None
    work_type_id: uuid.UUID | None = None
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None
    parent_task_id: uuid.UUID | None = None
    is_todo: bool | None = None
    recurrence: str | None = Field(default=None, max_length=16)


class TaskTransition(BaseModel):
    status: str = Field(min_length=1, max_length=40)


class TaskOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    component_id: uuid.UUID | None
    work_type_id: uuid.UUID | None = None
    ref: str | None = None
    title: str
    description: str | None
    status: str
    priority: str
    assignee_id: uuid.UUID | None
    reporter_id: uuid.UUID
    due_at: datetime | None
    parent_task_id: uuid.UUID | None
    milestone_id: uuid.UUID | None = None
    plan_ref: str | None = None
    plan_state: str = "active"
    is_todo: bool
    closed_at: datetime | None = None
    recurrence: str | None = None
    recurred_from_id: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TaskListResponse(BaseModel):
    items: list[TaskOut]
    total: int | None = None
    has_more: bool = False


# --- Plan-sync: manifest import (plan-sync SPEC §6, R5-R6) ---

PLAN_REF_RE = re.compile(r"^M\d+$")
TASK_REF_RE = re.compile(r"^M\d+-T\d+$")


class ManifestProject(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    key: str | None = Field(default=None, max_length=32)
    description: str | None = Field(default=None, max_length=8000)


class ManifestMilestone(BaseModel):
    plan_ref: str = Field(min_length=1, max_length=64)
    key: str | None = Field(default=None, max_length=32)
    name: str = Field(min_length=1, max_length=200)
    summary: str | None = Field(default=None, max_length=4000)
    description: str | None = Field(default=None, max_length=32000)
    status: str = Field(default="pending", max_length=40)
    sort_order: int = Field(default=0, ge=0, le=100000)
    start_at: datetime | None = None
    due_at: datetime | None = None

    @field_validator("plan_ref", "key")
    @classmethod
    def _validate_ref(cls, v: str | None) -> str | None:
        if v is not None and not PLAN_REF_RE.match(v):
            raise ValueError(f"Milestone ref must match M{{N}}: {v}")
        return v

    @field_validator("status")
    @classmethod
    def _validate_status(cls, v: str) -> str:
        if v not in MILESTONE_STATUSES:
            raise ValueError(f"Invalid milestone status: {v}")
        return v


class ManifestTask(BaseModel):
    plan_ref: str = Field(min_length=1, max_length=64)
    milestone_ref: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=32000)
    status: str = Field(default="pending", max_length=40)
    priority: str | None = Field(default=None, max_length=20)

    @field_validator("plan_ref")
    @classmethod
    def _validate_task_ref(cls, v: str) -> str:
        if not TASK_REF_RE.match(v):
            raise ValueError(f"Task ref must match M{{N}}-T{{N}}: {v}")
        return v

    @field_validator("milestone_ref")
    @classmethod
    def _validate_ms_ref(cls, v: str) -> str:
        if not PLAN_REF_RE.match(v):
            raise ValueError(f"milestone_ref must match M{{N}}: {v}")
        return v

    @field_validator("status")
    @classmethod
    def _validate_status(cls, v: str) -> str:
        if v not in PLAN_TASK_STATUS_MAP and v not in TASK_STATUSES:
            raise ValueError(f"Invalid task status: {v}")
        return v


class PlanImportManifest(BaseModel):
    manifest_version: int
    source_path: str = Field(default="", max_length=1000)
    plan_version: str = Field(default="", max_length=40)
    project: ManifestProject
    milestones: list[ManifestMilestone] = Field(default_factory=list, max_length=100)
    tasks: list[ManifestTask] = Field(default_factory=list, max_length=500)
    components: list[dict] = Field(default_factory=list, max_length=100)

    @field_validator("manifest_version")
    @classmethod
    def _validate_version(cls, v: int) -> int:
        if v != 1:
            raise ValueError(f"Unsupported manifest_version: {v}")
        return v


class ImportConflict(BaseModel):
    kind: str
    plan_ref: str | None = None
    detail: str


class ImportEntityCounts(BaseModel):
    created: int = 0
    updated: int = 0
    obsolete: int = 0
    reactivated: int = 0


class PlanImportResult(BaseModel):
    dry_run: bool
    milestones: ImportEntityCounts = Field(default_factory=ImportEntityCounts)
    tasks: ImportEntityCounts = Field(default_factory=ImportEntityCounts)
    conflicts: list[ImportConflict] = Field(default_factory=list)


# --- Batch F: activity, tickets, /me today & mentions ---


class ActivityCreate(BaseModel):
    subject_type: str = Field(pattern=r"^(project|task|ticket)$")
    subject_id: uuid.UUID
    kind: str = Field(default="comment", max_length=40)
    parent_activity_id: uuid.UUID | None = None
    body: str = Field(default="", max_length=8000)
    meta_json: dict | None = None
    is_internal: bool = False

    @field_validator("kind")
    @classmethod
    def _normalize_kind(cls, v: str) -> str:
        return normalize_activity_kind(v)

    @field_validator("meta_json")
    @classmethod
    def _meta_json_size(cls, v: dict | None) -> dict | None:
        if v is None:
            return v
        raw = json.dumps(v, separators=(",", ":"))
        if len(raw) > 8192:
            raise ValueError("meta_json exceeds max serialized size (8192 bytes)")
        return v


class ActivityOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    subject_type: str
    subject_id: uuid.UUID
    kind: str = "comment"
    actor_id: uuid.UUID | None = None
    actor_email: str | None = None
    parent_activity_id: uuid.UUID | None = None
    body: str
    meta_json: dict | None = None
    is_internal: bool = False
    created_at: datetime
    subject_ref: str | None = None
    subject_title: str | None = None

    model_config = {"from_attributes": True}


class ActivityListResponse(BaseModel):
    items: list[ActivityOut]
    total: int | None = None
    has_more: bool = False


class AttachmentOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    ticket_id: uuid.UUID | None = None
    task_id: uuid.UUID | None = None
    activity_id: uuid.UUID | None = None
    filename: str
    mime: str
    size_bytes: int
    storage_key: str
    created_by: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class AttachmentMetaOut(BaseModel):
    """Safe attachment metadata for feed rendering (no storage key)."""

    id: uuid.UUID
    filename: str
    mime: str
    size_bytes: int
    created_at: datetime

    model_config = {"from_attributes": True}


class TicketCreate(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=32000)
    status: str = Field(default="open", max_length=40)
    priority: str = Field(default="normal", max_length=20)
    queue_slug: str = Field(default="default", max_length=80)
    requester_email: str | None = None
    assignee_id: uuid.UUID | None = None
    work_type_id: uuid.UUID | None = None


class TicketPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=32000)
    status: str | None = Field(default=None, max_length=40)
    priority: str | None = Field(default=None, max_length=20)
    queue_slug: str | None = Field(default=None, max_length=80)
    requester_email: str | None = None
    assignee_id: uuid.UUID | None = None
    work_type_id: uuid.UUID | None = None


class TicketTransition(BaseModel):
    status: str = Field(min_length=1, max_length=40)


class TicketOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    ref: str | None = None
    work_type_id: uuid.UUID | None = None
    title: str
    description: str | None
    status: str
    priority: str
    queue_slug: str
    requester_email: str | None = None
    reporter_id: uuid.UUID
    assignee_id: uuid.UUID | None
    first_response_at: datetime | None = None
    resolved_at: datetime | None = None
    closed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TodayTicketBundle(BaseModel):
    ticket: TicketOut
    project_name: str


class TicketListResponse(BaseModel):
    items: list[TicketOut]
    total: int | None = None
    has_more: bool = False


class MentionWithContext(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_name: str
    activity_id: uuid.UUID
    excerpt: str
    created_at: datetime


class MentionListResponse(BaseModel):
    items: list[MentionWithContext]


class TodayTaskBundle(BaseModel):
    task: TaskOut
    project_name: str


class TodayResponse(BaseModel):
    items: list[TodayTaskBundle]
    watched_tickets: list[TodayTicketBundle] = Field(default_factory=list)


class WatchCreate(BaseModel):
    subject_type: str = Field(pattern=r"^(project|task|ticket)$")
    subject_id: uuid.UUID


class WatchDelete(BaseModel):
    subject_type: str = Field(pattern=r"^(project|task|ticket)$")
    subject_id: uuid.UUID


class WatchOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    subject_type: str
    subject_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class WatchListResponse(BaseModel):
    items: list[WatchOut]


class InboxCreate(BaseModel):
    body_md: str = Field(min_length=1, max_length=8000)


class InboxTriage(BaseModel):
    into: str = Field(pattern=r"^(task|ticket)$")
    project_id: uuid.UUID
    component_id: uuid.UUID | None = None
    priority: str = Field(default="normal", max_length=20)
    assignee_id: uuid.UUID | None = None


class InboxOut(BaseModel):
    id: uuid.UUID
    owner_id: uuid.UUID
    body_md: str
    meta_json: dict | None = None
    triaged_to_type: str | None = None
    triaged_to_id: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class InboxListResponse(BaseModel):
    items: list[InboxOut]
    total: int | None = None
    has_more: bool = False


class UserSearchResult(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str | None = None


class UnifiedSearchHit(BaseModel):
    id: str
    label: str
    subtitle: str
    href: str
    kind: str  # "project", "task", "ticket", "client", "prospect"


class TaskBatchUpdate(BaseModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    status: str | None = Field(default=None, max_length=40)
    priority: str | None = Field(default=None, max_length=20)
    assignee_id: uuid.UUID | None = None
    due_at: datetime | None = None


class TicketBatchUpdate(BaseModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    status: str | None = Field(default=None, max_length=40)
    priority: str | None = Field(default=None, max_length=20)
    assignee_id: uuid.UUID | None = None
    queue_slug: str | None = Field(default=None, max_length=80)


class RefSearchResult(BaseModel):
    id: str
    ref: str | None = None
    title: str
    project_id: str
    project_name: str
    kind: str  # "task" or "ticket"


_GITHUB_REPO_URL = re.compile(
    r"^https?://github\.com/([^/]+)/([^/.]+?)(?:\.git)?/?$",
    re.IGNORECASE,
)


class GithubLinkCreate(BaseModel):
    """Create a repo link. Supply owner+repo or a github.com URL plus a PAT."""

    owner: str | None = Field(default=None, max_length=200)
    repo: str | None = Field(default=None, max_length=200)
    github_repo_url: str | None = Field(default=None, max_length=500)
    github_token: str = Field(min_length=8, max_length=4000)
    component_id: uuid.UUID | None = None
    poll_interval_seconds: int = Field(default=300, ge=60, le=86400)

    @model_validator(mode="after")
    def _normalize_owner_repo(self) -> GithubLinkCreate:
        owner = self.owner
        repo = self.repo
        if self.github_repo_url:
            m = _GITHUB_REPO_URL.match(self.github_repo_url.strip())
            if not m:
                raise ValueError(
                    "github_repo_url must look like https://github.com/org/repo (GitHub.com only for MVP)"
                )
            owner, repo = m.group(1), m.group(2)
        if not owner or not repo:
            raise ValueError("owner and repo are required unless github_repo_url is set")
        return self.model_copy(
            update={
                "owner": owner.strip().lower(),
                "repo": repo.strip().lower(),
            }
        )


class GithubLinkPatch(BaseModel):
    """Partial update for a repo link. All fields are optional."""

    github_token: str | None = Field(default=None, min_length=8, max_length=4000)
    poll_interval_seconds: int | None = Field(default=None, ge=60, le=86400)


class GithubLinkOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    component_id: uuid.UUID | None = None
    owner: str
    repo: str
    poll_interval_seconds: int
    last_synced_at: datetime | None = None
    last_seen_sha: str | None = None
    sync_status: str = "idle"
    last_error: str | None = None
    last_error_at: datetime | None = None
    error_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class GithubSyncResult(BaseModel):
    upserted: int
    owner: str
    repo: str
    linked_refs: int = 0


class GithubSyncStatusItem(BaseModel):
    """Per-link sync health — returned by the sync-status endpoint."""

    link_id: uuid.UUID
    owner: str
    repo: str
    sync_status: str = "idle"
    last_synced_at: datetime | None = None
    last_error: str | None = None
    last_error_at: datetime | None = None
    error_count: int = 0


class GithubSyncStatusResponse(BaseModel):
    items: list[GithubSyncStatusItem]


class CommitSummary(BaseModel):
    """Read model for any UI widget — html_url is always present (see Batch I §I4.1)."""

    id: uuid.UUID
    project_id: uuid.UUID
    project_name: str
    github_link_id: uuid.UUID
    owner: str
    repo: str
    sha: str = Field(..., min_length=7, max_length=40)
    short_sha: str = Field(..., min_length=7, max_length=7)
    message: str
    message_preview: str = Field(..., min_length=1, max_length=400)
    html_url: str = Field(
        ...,
        min_length=8,
        description="Browser URL for this commit (GitHub REST html_url or derived https://github.com/{owner}/{repo}/commit/{sha}).",
    )
    committed_at: datetime
    author_name: str | None = None
    author_email: str | None = None


class GithubCommitListResponse(BaseModel):
    items: list[CommitSummary]
    total: int | None = None
    has_more: bool = False


class CommitSubjectRefCreate(BaseModel):
    """Create a ref for a commit that has already been synced (github_commit_id known)."""

    github_commit_id: uuid.UUID
    subject_type: str = Field(pattern=r"^(task|ticket)$")
    subject_id: uuid.UUID


class CommitSubjectRefPendingCreate(BaseModel):
    """Create a ref for a commit that has NOT been synced yet (local SHA only).

    ``project_id`` is inferred from the URL path. ``sha`` is the full 40-char hex SHA.
    ``ref`` is the task/ticket ref string (e.g. ``PROJ-456`` / ``PROJ-T-23``).
    """

    sha: str = Field(
        ..., min_length=40, max_length=40, pattern=r"^[0-9a-f]{40}$"
    )
    ref: str = Field(..., min_length=1, max_length=40)


class CommitBrief(BaseModel):
    """Lightweight commit info embedded in ref responses."""

    sha: str
    short_sha: str = ""
    message_preview: str = ""
    html_url: str
    author_name: str | None = None
    committed_at: datetime
    owner: str = ""
    repo: str = ""

    model_config = {"from_attributes": True}


class CommitSubjectRefOut(BaseModel):
    id: uuid.UUID
    github_commit_id: uuid.UUID | None = None
    sha: str | None = None
    project_id: uuid.UUID | None = None
    subject_type: str
    subject_id: uuid.UUID
    subject_ref: str | None = None
    subject_title: str | None = None
    subject_status: str | None = None
    subject_priority: str | None = None
    subject_description: str | None = None
    created_by: uuid.UUID
    created_at: datetime
    commit: CommitBrief | None = None

    model_config = {"from_attributes": True}


class CommitSubjectRefListResponse(BaseModel):
    items: list[CommitSubjectRefOut]


class GithubRefMeta(BaseModel):
    """Use inside activity / task `meta_json` under key `github_ref` (optional future validation)."""

    commit_id: uuid.UUID
    sha: str = Field(min_length=7, max_length=40)
    owner: str = Field(min_length=1, max_length=200)
    repo: str = Field(min_length=1, max_length=200)
    html_url: str = Field(min_length=8, max_length=2000)


# --- CRM: Prospects ---

VALID_PIPELINE_STAGES = frozenset({
    "target", "connected", "engaged", "call_scheduled", "call_done",
    "proposal_sent", "negotiating", "won", "lost",
})
TERMINAL_PIPELINE_STAGES = frozenset({"won", "lost"})


class ProspectCreate(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    pipeline_stage: str = Field(default="target", max_length=20)
    pipeline_value: float | None = Field(default=None, ge=0)
    source: str | None = Field(default=None, max_length=30)
    industry: str | None = Field(default=None, max_length=100)
    zone: str | None = Field(default=None, max_length=100)
    first_contact_date: date | None = None
    notes: str | None = Field(default=None, max_length=16000)
    contact_name: str | None = Field(default=None, max_length=200)
    contact_email: str | None = Field(default=None, max_length=320)
    contact_phone: str | None = Field(default=None, max_length=50)
    org_email: str | None = Field(default=None, max_length=320)
    org_phone: str | None = Field(default=None, max_length=50)
    working_schedule: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=16000)
    service: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=4000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    custom_fields: dict[str, str] | None = None

    @field_validator("pipeline_stage")
    @classmethod
    def validate_stage(cls, v: str) -> str:
        if v not in VALID_PIPELINE_STAGES:
            raise ValueError(f"Invalid stage: {v}. Must be one of {sorted(VALID_PIPELINE_STAGES)}")
        return v


class ProspectUpdate(BaseModel):
    company_name: str | None = Field(default=None, min_length=1, max_length=200)
    pipeline_stage: str | None = Field(default=None, max_length=20)
    pipeline_value: float | None = Field(default=None, ge=0)
    source: str | None = Field(default=None, max_length=30)
    industry: str | None = Field(default=None, max_length=100)
    zone: str | None = Field(default=None, max_length=100)
    first_contact_date: date | None = None
    notes: str | None = Field(default=None, max_length=16000)
    contact_name: str | None = Field(default=None, max_length=200)
    contact_email: str | None = Field(default=None, max_length=320)
    contact_phone: str | None = Field(default=None, max_length=50)
    org_email: str | None = Field(default=None, max_length=320)
    org_phone: str | None = Field(default=None, max_length=50)
    working_schedule: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=16000)
    service: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=4000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    custom_fields: dict[str, str] | None = None

    @field_validator("pipeline_stage")
    @classmethod
    def validate_stage(cls, v: str | None) -> str | None:
        if v is not None and v not in VALID_PIPELINE_STAGES:
            raise ValueError(f"Invalid stage: {v}. Must be one of {sorted(VALID_PIPELINE_STAGES)}")
        return v


class ProspectStageChange(BaseModel):
    stage: str = Field(..., max_length=20)

    @field_validator("stage")
    @classmethod
    def validate_stage(cls, v: str) -> str:
        if v not in VALID_PIPELINE_STAGES:
            raise ValueError(f"Invalid stage: {v}. Must be one of {sorted(VALID_PIPELINE_STAGES)}")
        return v


class ProspectOut(BaseModel):
    id: uuid.UUID
    company_name: str
    pipeline_stage: str
    pipeline_value: float | None = None
    source: str | None = None
    industry: str | None = None
    zone: str | None = None
    first_contact_date: date | None = None
    last_interaction: datetime | None = None
    next_action: str | None = None
    next_action_date: date | None = None
    notes: str | None = None
    contact_name: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    org_email: str | None = None
    org_phone: str | None = None
    working_schedule: str | None = None
    message: str | None = None
    service: str | None = None
    address: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    custom_fields: dict[str, str] = Field(default_factory=dict)
    client_id: uuid.UUID | None = None
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProspectStageChangeResponse(ProspectOut):
    promoted_client: ClientOut | None = None
    promoted_project: ProjectOut | None = None


class ProspectPromoteResponse(BaseModel):
    client: ClientOut
    project: ProjectOut


class ProspectListResponse(BaseModel):
    items: list[ProspectOut]
    total: int | None = None
    has_more: bool = False


# --- M2: Clients + Contacts ---

def slugify(name: str) -> str:
    s = name.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = s.strip("-")[:80]
    return s or "client"


class ClientCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    industry: str | None = Field(default=None, max_length=100)
    zone: str | None = Field(default=None, max_length=100)
    source: str | None = Field(default=None, max_length=30)
    notes: str | None = Field(default=None, max_length=16000)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=50)
    working_schedule: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=16000)
    service: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=4000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    custom_fields: dict[str, str] | None = None


class ClientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    industry: str | None = Field(default=None, max_length=100)
    zone: str | None = Field(default=None, max_length=100)
    source: str | None = Field(default=None, max_length=30)
    notes: str | None = Field(default=None, max_length=16000)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=50)
    working_schedule: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=16000)
    service: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=4000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    custom_fields: dict[str, str] | None = None


class ClientOut(BaseModel):
    id: uuid.UUID
    prospect_id: uuid.UUID | None = None
    name: str
    slug: str
    industry: str | None = None
    zone: str | None = None
    source: str | None = None
    notes: str | None = None
    email: str | None = None
    phone: str | None = None
    working_schedule: str | None = None
    message: str | None = None
    service: str | None = None
    address: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    custom_fields: dict[str, str] = Field(default_factory=dict)
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ClientListResponse(BaseModel):
    items: list[ClientOut]
    total: int | None = None
    has_more: bool = False


class ClientProjectOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    status: str
    template_key: str | None = None


class ClientProjectListResponse(BaseModel):
    items: list[ClientProjectOut]


# --- Client Health Dashboard ---


class ClientHealthItem(BaseModel):
    client_id: uuid.UUID
    client_name: str
    client_slug: str
    project_count: int
    task_completion_pct: float | None = None
    open_ticket_count: int
    days_since_last_activity: int | None = None
    days_since_project_update: int | None = None
    health_score: int | None = None
    health_label: str | None = None  # green / yellow / red / null


class ClientHealthListResponse(BaseModel):
    items: list[ClientHealthItem]


class ClientContactCreate(BaseModel):
    prospect_id: uuid.UUID | None = None
    user_id: uuid.UUID | None = None
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(max_length=320)
    phone: str | None = Field(default=None, max_length=50)
    title: str | None = Field(default=None, max_length=200)
    role: str = Field(default="contact", max_length=30)
    is_primary: bool = False
    notes: str | None = Field(default=None, max_length=16000)


class ClientContactUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=50)
    title: str | None = Field(default=None, max_length=200)
    role: str | None = Field(default=None, max_length=30)
    is_primary: bool | None = None
    notes: str | None = Field(default=None, max_length=16000)
    user_id: uuid.UUID | None = None


class ClientContactOut(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    prospect_id: uuid.UUID | None = None
    user_id: uuid.UUID | None = None
    user_email: str | None = None
    user_name: str | None = None
    name: str
    email: str
    phone: str | None = None
    title: str | None = None
    role: str
    is_primary: bool
    notes: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ClientContactListResponse(BaseModel):
    items: list[ClientContactOut]


# --- M3: Project-client linking & access ---


class ProjectClientLinkRequest(BaseModel):
    client_id: uuid.UUID


class ProjectClientOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    client_slug: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ProjectClientListResponse(BaseModel):
    items: list[ProjectClientOut]


class ProjectClientSearchHit(BaseModel):
    client_id: uuid.UUID
    client_name: str
    client_slug: str
    contact_name: str | None = None
    contact_email: str | None = None


class ProjectClientSearchResponse(BaseModel):
    items: list[ProjectClientSearchHit]


class ClientSummary(BaseModel):
    id: uuid.UUID
    name: str
    slug: str


class ClientAccessCreate(BaseModel):
    client_contact_id: uuid.UUID
    role: str = "view"
    can_view_tasks: bool = True
    can_view_tickets: bool | None = None
    can_create_tasks: bool = False


class ClientAccessUpdate(BaseModel):
    role: str | None = None
    can_view_tasks: bool | None = None
    can_view_tickets: bool | None = None
    can_create_tasks: bool | None = None


class ClientAccessOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    client_contact_id: uuid.UUID
    contact_name: str | None = None
    contact_email: str | None = None
    client_id: uuid.UUID | None = None
    client_name: str | None = None
    role: str
    can_view_tasks: bool
    can_view_tickets: bool
    can_create_tasks: bool
    created_by: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class ClientAccessListResponse(BaseModel):
    items: list[ClientAccessOut]


class ProjectClientContactOut(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    client_name: str | None = None
    name: str
    email: str
    phone: str | None = None
    title: str | None = None
    role: str
    is_primary: bool

    model_config = {"from_attributes": True}


class ProjectClientContactListResponse(BaseModel):
    items: list[ProjectClientContactOut]


class MyStatsOut(BaseModel):
    open_tasks: int
    overdue_tasks: int
    done_this_week: int
    inbox_count: int
    mention_count: int
    open_tickets: int


class PipelineStageStats(BaseModel):
    stage: str
    label: str
    count: int
    value: float


class PipelineStatsOut(BaseModel):
    by_stage: list[PipelineStageStats]
    total_value: float
    won_value: float
    lost_value: float
    conversion_rate: float | None
    needs_attention_count: int = 0


class GlobalStatsOut(BaseModel):
    total_projects: int
    active_projects: int
    open_tasks: int
    open_tickets: int
    total_prospects: int
    total_clients: int


# ── User API keys ───────────────────────────────────────────────────────


class UserApiKeyCreate(BaseModel):
    label: str | None = Field(default=None, max_length=100)


class UserApiKeyOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    key_prefix: str
    label: str | None = None
    last_used_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserApiKeySecretOut(UserApiKeyOut):
    plaintext: str = ""


class UserApiKeyListResponse(BaseModel):
    items: list[UserApiKeyOut]


# --- RFP integration ---

class RfpAwardPayload(BaseModel):
    company_name: str = Field(min_length=1, max_length=300)
    contact_email: str = Field(min_length=3, max_length=254)
    contact_name: str | None = Field(default=None, max_length=200)
    rfp_title: str | None = Field(default=None, max_length=500)
    rfp_url: str | None = Field(default=None, max_length=2000)


class RfpAwardResponse(BaseModel):
    client_id: uuid.UUID
    client_name: str
    project_id: uuid.UUID
    project_name: str
    prospect_id: uuid.UUID


# --- Platform identity ---

class WhoamiUser(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str | None = None


class WhoamiCompany(BaseModel):
    client_id: uuid.UUID
    name: str
    role: str


class WhoamiResponse(BaseModel):
    user: WhoamiUser
    companies: list[WhoamiCompany]


# --- Multi-tenancy ---

class TenantCreate(BaseModel):
    slug: str = Field(
        min_length=1,
        max_length=50,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    )
    name: str = Field(min_length=1, max_length=200)
    settings: dict | None = Field(default=None)


class TenantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    settings: dict | None = Field(default=None)
    is_active: bool | None = Field(default=None)


class TenantOut(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    settings: dict
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
