import argparse
import json
from time import perf_counter

from cinezo_ai.assistant.app import runtime
from cinezo_ai.assistant.enums import Role, parse_enum
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import Context


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--executor", choices=["mock", "backend"])
    parser.add_argument("questions", nargs="+")
    args = parser.parse_args()
    settings = Settings()
    if args.executor:
        settings.executor = args.executor
    with runtime(settings) as assistant:
        for question in args.questions:
            start = perf_counter()
            answer = assistant.chat(question, Context(parse_enum(Role, Role.CLIENT), False))
            print(
                json.dumps(
                    dict(
                        question=question,
                        **answer.model_dump(),
                        latency_ms=round((perf_counter() - start) * 1000),
                    ),
                    ensure_ascii=False,
                ),
                flush=True,
            )


if __name__ == "__main__":
    main()
