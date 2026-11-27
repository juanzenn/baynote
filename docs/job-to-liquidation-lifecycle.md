# Job → liquidación lifecycle (through client payment claim)

Companion to [ADR 0008](./adr/0008-liquidations-resource.md) and [#200](https://github.com/juanzenn/baynote/issues/200). Stops at the client payment **claim** (`in_review`); Caja / owe lines are out of scope here.

Actors: **member** (job lines), **manager** (owner or administrator — liquidaciones), **customer** (public token page).

## Happy path

```mermaid
flowchart LR
  draft[Job draft] --> progress[Job in_progress]
  progress --> units[Free liquidatable units]
  units --> createLiq[Manager creates liquidación]
  createLiq --> armado[Liquidación in_progress]
  armado --> send[Manager sends order]
  send --> waiting[waiting_on_payment]
  waiting --> clientPay[Customer submits claim]
  clientPay --> review[in_review]
```

| Step | Who | Action | What changes | Can go back? |
| --- | --- | --- | --- | --- |
| 1 | Member/manager | Create job | Job `draft`. No liquidatable units. | Discard draft (hard-delete). |
| 2 | Member/manager | Mark job `in_progress` (or `completed`) | Sync creates/updates **free** units from parts/labor. | Set job to `draft` / `cancelled` → sync **deletes** free + drafting-attached units. |
| 3 | Member | Edit parts/labor | Free units mirror amounts; if a drafting liquidación exists for that customer, new free units auto-**attach**. | Edit/delete lines while drafting-attached still allowed. |
| 4 | Manager | Create liquidación for customer | Status `in_progress`. Free units for that customer attach. At most **one open** liquidación per customer. | **Discard** → `cancelled`; units back to `free`. |
| 5 | Manager | Select lines → send order | Status `waiting_on_payment`. Unselected attached units released to `free`. Share link live. Lines **frozen**. | **Reopen** → `in_progress` (blocked if active payment plan). Or **discard** → `cancelled`. |
| 6 | Customer | Open `/t/l/[token]`, submit method + reference + proof | Status `in_review`. Still frozen. | Manager **return to waiting** (clears claim + proof). |
| 7 | Manager | Confirm (or report manual from waiting) | Status `completed` (paid units liquidated). | No reopen. Out of scope for this doc. |

## Job exits while a liquidación exists

| Job action | Liquidación `in_progress` | Liquidación `waiting` / `in_review` |
| --- | --- | --- |
| Status → `draft` or `cancelled` | Sync drops drafting-attached units. If none left on that liquidación → **auto-cancel** (`cancelled`, share token rotated). | Units stay frozen (snapshot). Job lines stay locked. Manager must **discard** (or reopen/return then discard) the liquidación. |
| Discard draft (DELETE, draft only) | Cascade deletes any leftover units; then empty `in_progress` for that customer is **auto-cancelled** if still open with zero attached. | N/A for a true draft (no syncable units). |

Jobs are **not** deleted when cancelled — cancel is a status. Hard-delete is draft-only.

## Confidence map (forward / back)

```mermaid
stateDiagram-v2
  [*] --> jobDraft: create job
  jobDraft --> jobProgress: start work
  jobDraft --> [*]: discard draft
  jobProgress --> jobDraft: back to draft
  jobProgress --> jobCancelled: cancel job
  jobProgress --> liqArmado: create liquidación
  jobCancelled --> [*]: units dropped / empty liq auto-cancelled
  liqArmado --> waiting: send order
  liqArmado --> liqCancelled: discard
  waiting --> liqArmado: reopen
  waiting --> inReview: customer claim
  waiting --> liqCancelled: discard
  inReview --> waiting: return claim
  inReview --> liqCancelled: discard
  inReview --> completed: confirm
  liqCancelled --> [*]
  completed --> [*]
```

- **Safe reverse while drafting:** job draft/cancel, liquidación discard, line edits.
- **Sent order:** reopen only without an active plan; otherwise discard cancels plan installments + releases units.
- **After customer claim:** return clears attestation; discard cancels the whole order.
- **Completed:** terminal for this flow.

## Unit statuses (quick)

| Unit | Meaning |
| --- | --- |
| `free` | Available; mirrors job line. |
| `attached` | Held by one liquidación. Live mirror if liquidación `in_progress`; snapshot if waiting/in_review. |
| `liquidated` | Paid history; job line locked forever. |
