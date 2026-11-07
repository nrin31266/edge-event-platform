# Product requirements

Status: the event workspace scope below was accepted by the project lead on
08/11/2026. Implementation and verification evidence are separate from approval;
see the [architecture](../architecture/overview.md) and
[testing strategy](../testing/strategy.md).

## Actors and accepted workflows

| Actor    | Responsibilities                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Attendee | Discover published events, search/filter by time, register without an account, save/open a private QR ticket and cancel a confirmed ticket |
| Staff    | Authenticate, select published events assigned to them, check the schedule/location and scan tickets with clear results                    |
| Admin    | Manage event drafts/publication, registrations, attendance analytics, Staff accounts and event assignments; view an aggregate Dashboard    |

1. Admin creates a draft using its name, description, location, schedule, capacity
   and an optional HTTPS cover URL. The backend generates the slug when omitted;
   renaming an event keeps its shared link stable.
2. Admin can assign multiple Staff to an event. A Staff account can work at multiple
   events. Creating an account alone grants no event access. Removing one pair
   preserves other assignments and check-in history. Admin can operate any event.
3. Published events are discoverable. Attendees can search names/locations and
   filter upcoming, ongoing or past events. Registration closes at the event end,
   when capacity is full, or when its status is no longer published.
4. Successful registration issues a private claim link and an opaque QR token.
   The receipt must offer copy/save/open before leaving. Email confirmation uses
   the same identity, schedule and location; the UI cannot claim delivery without
   evidence. QR payloads contain no personal information.
5. A claimed, confirmed ticket can be cancelled after confirmation. The client
   reloads server state and removes the QR while cancellation is pending. A ticket
   already checked in cannot be cancelled.
6. Staff chooses a server-authorized event instead of typing its ID. Check-in must
   reject missing/revoked assignments and concurrent duplicate scans. The success
   audit and ticket update commit together. Lost responses have an unknown outcome;
   the client must not automatically replay a write or claim it was not recorded.
7. Admin sees real totals across all data, event status breakdown, upcoming events
   and drafts to prepare. Event pages link information, registrations, analytics
   and assignments. Filters, pagination, reset, refresh and last-load times support
   daily operation. Closing/cancelling an event requires confirming its name.

## Quality expectations

Use the existing Raleway / Stone / Blue / shadcn system. Keep desktop/mobile flows
accessible with native links, labels, keyboard focus, textual status and useful
empty/error states. Failed/missing covers have a stable calendar fallback.
Preserve dirty forms and pending writes during same-Admin temporary session errors;
discard private state after identity loss. Stop cameras on hide, logout or denial.
Validate external input and enforce all permissions on the server.

Concrete contracts and integrity rules belong in
[backend design](../architecture/backend-design.md) and
[database schema](../architecture/database-schema.md). Local checks cannot prove
hosted availability, physical camera behavior or provider delivery.

## Non-goals

Payments, attendee accounts/OTP, ticket reissue, account deletion/password recovery,
complex email automation, realtime infrastructure, R2 uploads, microservices and
native apps are outside this accepted scope. Existing authentication and operational
endpoints do not each require a product screen. Remote migrations, deployment and
push require separate task authorization.
