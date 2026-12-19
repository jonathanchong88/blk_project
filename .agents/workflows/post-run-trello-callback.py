"""Reusable post-run workflow script for Antigravity `run_workflow`.

Verifies repo status/tests and executes a safe Trello API callback
(resolving card and target list ARIs via Trello MCP tools).

Args:
    ticket_id (str): Ticket ID, e.g. "PS-605" (required).
    card_url (str): Trello card URL, e.g. "https://trello.com/c/GUPloIK2" (required).
    target_list (str): Destination Trello list name (default: "Ready for Review").
    dry_run (bool): When True (default), preview exact API payloads without mutating Trello.
    run_tests (bool): When True (default), run frontend and backend test suites.
"""

import json

ticket_id = str(args.get("ticket_id", "")).strip()
card_url = str(args.get("card_url", "")).strip()
target_list = str(args.get("target_list", "Ready for Review")).strip()
dry_run = bool(args.get("dry_run", True))
run_tests = bool(args.get("run_tests", True))

if not ticket_id:
    raise ValueError("Missing required arg: ticket_id (e.g. 'PS-605')")
if not card_url:
    raise ValueError("Missing required arg: card_url (e.g. 'https://trello.com/c/GUPloIK2')")

phase("1. Verify Repo & Tests")
log(f"Ticket: {ticket_id} | dry_run={dry_run} | run_tests={run_tests}")

if run_tests:
    verify_prompt = (
        "Inspect the workspace and run verification in a single turn:\n"
        "1. Run `git branch --show-current && git log -1 --oneline`.\n"
        "2. Run `cd frontend && npm test` and record pass/fail + concise tail line.\n"
        "3. Run `cd backend && npm test` and record pass/fail + concise tail line.\n"
        "Return structured JSON with branch, latest_commit, frontend_passed, backend_passed, "
        "all_passed (true only if both suites exited 0), and a concise 1-2 line summary."
    )
else:
    verify_prompt = (
        "Run `git branch --show-current && git log -1 --oneline`.\n"
        "Do NOT run test suites (run_tests=false).\n"
        "Return structured JSON with branch, latest_commit, frontend_passed=true, "
        "backend_passed=true, all_passed=true, and a concise summary noting tests were skipped."
    )

verify_result = await agent(
    verify_prompt,
    schema={
        "type": "object",
        "properties": {
            "branch": {"type": "string"},
            "latest_commit": {"type": "string"},
            "frontend_passed": {"type": "boolean"},
            "backend_passed": {"type": "boolean"},
            "all_passed": {"type": "boolean"},
            "summary": {"type": "string"},
        },
        "required": [
            "branch",
            "latest_commit",
            "frontend_passed",
            "backend_passed",
            "all_passed",
            "summary",
        ],
    },
    role="Workflow Verifier",
    model="flash",
)

all_passed = bool(verify_result["all_passed"])
should_move = all_passed and not dry_run
status_badge = "PASS" if all_passed else "FAIL"
tests_line = (
    "skipped (run_tests=false)"
    if not run_tests
    else (
        f"frontend={'PASS' if verify_result['frontend_passed'] else 'FAIL'}, "
        f"backend={'PASS' if verify_result['backend_passed'] else 'FAIL'}"
    )
)

comment_text = (
    f"[{status_badge}] Post-run verification for **{ticket_id}**\n"
    f"- Branch: `{verify_result['branch']}`\n"
    f"- Commit: `{verify_result['latest_commit']}`\n"
    f"- Tests: {tests_line}\n"
    f"- Summary: {verify_result['summary']}"
)
if not all_passed:
    comment_text += "\n- Card was NOT moved because verification failed."

log(f"Verification {status_badge}: branch={verify_result['branch']} | tests={tests_line}")

phase("2. Trello API Callback")
log(
    f"Resolving card ({card_url}) and target list ('{target_list}') "
    f"[dry_run={dry_run}, will_move={should_move}]..."
)

trello_prompt = f"""You are executing the post-run Trello API callback for {ticket_id}.
1. First read `/Users/jonathan/.gemini/config/plugins/trello/skills/trello-use/SKILL.md`.
2. Call `trelloReadCard` on server `trello_trello` with `action: "get"` and `cardIdOrUrl: "{card_url}"`.
   Extract `card_id` (the full `ari:cloud:trello::card/...` ARI), `board_id` (`boardId` ARI), `card_name`, and `current_list` (`list.name`).
3. Call `trelloReadList` on server `trello_trello` with `action: "list_by_board"` and `boardId: board_id`.
   Find the list whose `name` matches "{target_list}" (case-insensitive).
   If no match is found, do NOT mutate anything; return `status: "error"`, `error: "target_list not found"`, and include `available_lists`.
4. Mode rules:
   - `dry_run` is `{str(dry_run).lower()}`.
   - `all_passed` is `{str(all_passed).lower()}`.
   - `comment_text` is:
```
{comment_text}
```
   - If `dry_run` is `true`: DO NOT call `trelloWriteCard` at all. Return `status: "dry_run"`, `comment_posted: false`, `card_moved: false`, and the exact `planned_actions` JSON payload preview.
   - If `dry_run` is `false` and `all_passed` is `true`:
     a. Call `trelloWriteCard` with `action: "add_comment"`, `cardId: card_id`, `text: comment_text`.
     b. Call `trelloWriteCard` with `action: "move"`, `cardId: card_id`, `listId: target_list_id`.
     Return `status: "updated"`, `comment_posted: true`, `card_moved: true`.
   - If `dry_run` is `false` and `all_passed` is `false`:
     a. Call `trelloWriteCard` with `action: "add_comment"`, `cardId: card_id`, `text: comment_text`.
     b. Do NOT move the card.
     Return `status: "failed_not_moved"`, `comment_posted: true`, `card_moved: false`.

Always return the exact ARIs resolved (`card_id`, `board_id`, `target_list_id`) and `available_lists`.
"""

trello_result = await agent(
    trello_prompt,
    schema={
        "type": "object",
        "properties": {
            "status": {
                "type": "string",
                "enum": ["dry_run", "updated", "failed_not_moved", "error"],
            },
            "card_id": {"type": "string"},
            "card_name": {"type": "string"},
            "board_id": {"type": "string"},
            "current_list": {"type": "string"},
            "target_list_id": {"type": "string"},
            "available_lists": {"type": "array", "items": {"type": "string"}},
            "comment_posted": {"type": "boolean"},
            "card_moved": {"type": "boolean"},
            "planned_actions": {"type": "object"},
            "error": {"type": "string"},
        },
        "required": [
            "status",
            "card_id",
            "board_id",
            "comment_posted",
            "card_moved",
        ],
    },
    role="Trello API Callback",
    model="flash",
)

log(f"Callback status={trello_result['status']} | comment_posted={trello_result['comment_posted']} | card_moved={trello_result['card_moved']}")

print(json.dumps({
    "ticket_id": ticket_id,
    "dry_run": dry_run,
    "all_passed": all_passed,
    "verification": verify_result,
    "trello_callback": trello_result,
}, indent=2))
