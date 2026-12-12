from cinezo_data.config import Settings
from cinezo_data.models import Agent, AuthorizationContext, DataOrigin, Message, Role, Sample
from cinezo_data.runtime_context import attach_runtime_context, load_system_prompts


def test_trusted_prompt_matches_manager_scope_and_reference_time() -> None:
    settings = Settings()
    sample = Sample(
        sample_id="business.test.001",
        scenario_id="business.test",
        agent=Agent.BUSINESS,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        language="vi",
        messages=(Message(role="user", content="Doanh thu hôm qua là bao nhiêu?"),),
        authorization_context=AuthorizationContext(role=Role.MANAGER, branch_ids=(3,)),
        tools=(),
        expected_calls=(),
    )
    row = attach_runtime_context(sample, settings, load_system_prompts(settings.contracts_dir)[sample.agent])
    assert row.runtime_context is not None
    assert row.runtime_context.branch_ids == (3,)
    assert row.runtime_context.role == Role.MANAGER
    assert row.messages[0].role == "system"
    assert "2026-12-10T10:00:00+07:00" in row.messages[0].content
    assert "Phạm vi chi nhánh được cấp: 3" in row.messages[0].content
    assert "3: Cinezo Thủ Đức" in row.messages[0].content
    assert "1: Cinezo Quận 1" not in row.messages[0].content
    assert row.messages[-1] == sample.messages[-1]


def test_admin_sees_full_branch_directory() -> None:
    settings = Settings()
    sample = Sample(
        sample_id="business.admin.001",
        scenario_id="business.admin",
        agent=Agent.BUSINESS,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        language="vi",
        messages=(Message(role="user", content="Doanh thu Quận 7?"),),
        authorization_context=AuthorizationContext(role=Role.ADMIN),
        tools=(),
        expected_calls=(),
    )
    row = attach_runtime_context(sample, settings, load_system_prompts(settings.contracts_dir)[sample.agent])
    prompt = row.messages[0].content
    assert "1: Cinezo Quận 1" in prompt
    assert "2: Cinezo Quận 7 (alias: Quận 7, Q7, Phú Mỹ Hưng)" in prompt
    assert "5: Cinezo Bình Thạnh" in prompt
