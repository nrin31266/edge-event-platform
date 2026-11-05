# Product requirements — draft scope

Status: planned product requirements, not an implementation claim.
The project lead must validate workflow details before each feature phase.

## Actors

| Actor    | Planned responsibilities                                                                  |
| -------- | ----------------------------------------------------------------------------------------- |
| Attendee | View event information, register publicly, receive a QR ticket                            |
| Staff    | Authenticate, scan QR tickets, check in attendees, see valid/invalid/already-used results |
| Admin    | Authenticate, manage events, view registrations and attendance analytics                  |

Attendee authentication is not currently required for the planned MVP.
Staff/admin authentication and authorization are implemented in the backend;
the corresponding product screens remain planned. See the
[architecture overview](../architecture/overview.md#implemented-foundation) for
current implementation status.

## Future MVP

1. Admin manages events.
2. Attendee registers publicly for an event.
3. System issues a QR ticket without unnecessary personal information.
4. Authenticated staff validates a ticket and records attendance.
5. Duplicate check-in is rejected, including concurrent attempts.
6. Admin sees an attendance dashboard and basic attendance analytics.

Concrete backend models and contracts are documented in
[backend design](../architecture/backend-design.md) and
[database schema](../architecture/database-schema.md). Their implementation does
not establish team approval of the draft scope or completion of the product UI;
shared changes still require review before merge.

## Quality expectations

Keep flows understandable, accessible, and useful on desktop and mobile.
Validate input and enforce permissions on the server. Preserve attendance data
integrity. Use real test results, measurements, and demo evidence; do not invent
claims about scalability, security, or performance.

## Initial MVP non-goals

Payment processing, AI features, complex email automation, microservices, native
mobile apps, custom multi-region database infrastructure, and unnecessary realtime
infrastructure are outside the initial scope.

## Implementation status

This document owns planned product scope. See the
[architecture overview](../architecture/overview.md#implemented-foundation) for what
exists today; foundation infrastructure is not completion of these requirements.
