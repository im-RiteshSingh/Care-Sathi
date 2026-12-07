# CareSaathi Security Specification & Red-Team Verification Plan

## 1. Core Data Invariants
1. **Verified Identity Required**: No unauthenticated or unverified (`email_verified != true`) user may read or write any document in any collection.
2. **Authoritative Role & Tenant Source**: User `agencyId`, `role` (`OWNER` | `ADMIN` | `STAFF`), and `status` (`Active` | `Inactive`) are read strictly from `/memberships/{request.auth.uid}`. Client claims and client payloads are never trusted for authorization.
3. **Tenant Isolation**: Every document in `patients`, `staff`, `services`, `appointments`, `staff_leaves`, `appointment_events`, `audit_logs`, and `invitations` carries an immutable `agencyId` field. Cross-agency `get`, `list`, `create`, `update`, and `delete` operations are denied.
4. **No Self-Role or Self-Agency Assignment**:
   - New `OWNER` memberships require atomically creating a new `agencies/{agencyId}` owned by `request.auth.uid` (`!exists` prior to batch).
   - New `ADMIN` or `STAFF` memberships require a `Pending` invitation in `/invitations/{invitationId}` whose `email` matches `request.auth.token.email`, atomically transitioned to `Accepted`.
   - No user may modify their own `role` or `agencyId` in `/users` or `/memberships`.
5. **Minimum-Necessary Patient Access**:
   - `OWNER` and `ADMIN` may manage agency `/patients`.
   - `STAFF` (Caregivers) cannot `get` or `list` the `/patients` collection directly; they view only the operational visit fields (`patientName`, `patientPhone`, `patientAddress`, `notes`) on appointments where `caregiverId == member.staffId`.
6. **Temporal & Audit Integrity**:
   - `createdAt` and `updatedAt` must equal `request.time` on creation/update (`createdAt` immutable on update).
   - `audit_logs` and `appointment_events` are strictly append-only (`allow update, delete: if false`).
7. **Synchronous Deactivation**: Setting `memberships/{uid}.status = 'Inactive'` immediately revokes all reads and writes for that user across every collection.
8. **Private Two-Way Messaging & Split Photo Media**:
   - Every `/messages/{messageId}` and `/message_media/{mediaId}` document is scoped by immutable `agencyId` and `threadId` (`staffId` for `STAFF`, `userId` for `ADMIN`).
   - Only the Agency `OWNER` and that exact thread's participant (`STAFF` matching `memberStaffId()`, or `ADMIN` matching `request.auth.uid`) may read or send messages in that thread. `STAFF` and `ADMIN` cannot read each other's threads.
   - Message text and sender identity are strictly immutable; the ONLY permitted update is transitioning `seen: false -> true` by the **recipient** (`existing().senderUid != request.auth.uid`) with `seenAt == request.time`.
   - Photo attachments live in write-once `/message_media/{mediaId}` (`allow list, update, delete: if false`), verified atomically with `existsAfter`/`getAfter` against their parent message, capped at 560,000 chars (`<= 400 KB` raw JPEG/PNG/WebP data URL).
9. **Agency Suspension Lockdown**: When `/agencies/{agencyId}.status == 'Suspended'`, all operational writes (`patients`, `staff`, `services`, `appointments`, `staff_leaves`, `invitations`, `messages`, `message_media`) are denied at the rules layer and Express API. Members may still `get` their agency status doc so the UI displays a clear suspended notice.
10. **Owner Employee Data Erasure**: Only an active `OWNER` of an active agency may permanently delete non-owner employees (`staff`, `memberships`, `users`), `invitations`, `staff_leaves`, `messages`, and `message_media` strictly matching their own `agencyId`. Owners can never delete themselves or another `OWNER`. Immutable `audit_logs` record every erasure event.
11. **Bootstrapped Developer Platform Admin**: Strictly bound to verified email `riteshlalganj4@gmail.com` (`email_verified == true`). May inspect agencies, memberships, users, staff roster counts, invitations, and audit logs, suspend/reactivate agencies, and deactivate/reactivate accounts, while private `patients`, `messages`, and `message_media` remain isolated to the agency.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read/List**: User from Agency A queries `/patients`, `/appointments`, or `/messages` with `.where('agencyId', '==', 'agency-b')` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation (Create)**: Public user creates `/memberships/{uid}` with `role: 'ADMIN'` or `role: 'OWNER'` targeting an existing `agencyId` -> `PERMISSION_DENIED`.
3. **Self-Role Escalation (Update)**: Active `STAFF` user updates `/memberships/{uid}` or `/users/{uid}` changing `role` to `'OWNER'` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: `ADMIN` creates a `/patients/{id}` payload with extra unexpected field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write to `/patients`, `/appointments`, or `/messages` -> `PERMISSION_DENIED`.
6. **Caregiver Patient Directory Scrape**: Active `STAFF` user calls `list` or `get` on `/patients` -> `PERMISSION_DENIED`.
7. **Caregiver Cross-Staff Appointment Read**: `STAFF` user A attempts to `get` or `list` appointments assigned to `STAFF` user B -> `PERMISSION_DENIED`.
8. **Caregiver Reassigning Visit / Changing Price/Patient**: `STAFF` user updates `caregiverId` or `patientId` on their assigned appointment -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: `STAFF` user attempts to edit a `Completed` or `Cancelled` appointment, or revert `seen: true -> false` on a message -> `PERMISSION_DENIED`.
10. **Admin Modifying Owner Settings or Privileges**: `ADMIN` attempts to update `/agencies/{agencyId}` or `/memberships/{ownerUid}` -> `PERMISSION_DENIED`.
11. **Invitation Hijack**: Attacker with verified email `attacker@evil.com` tries to accept an invitation issued for `nurse@agency.in` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering / Client Timestamp Spoofing**: Any user attempts to `update` or `delete` `/audit_logs/{id}` or write `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.
13. **Cross-Staff Message & Photo Snooping**: `STAFF` A or `ADMIN` attempts to `get`/`list` `/messages` or `get` `/message_media` belonging to `STAFF` B's `threadId`, or `list` `/message_media` -> `PERMISSION_DENIED`.
14. **Message Content Tampering & Self-Seen Forgery**: Sender attempts to edit `text`, spoof `senderUid`, send an orphaned `/message_media` doc without a matching `/messages` batch write, or mark their own message `seen: true` -> `PERMISSION_DENIED`.
15. **Oversized or Non-Image Media Injection**: User writes an HTML/SVG `data:text/html` payload or >560KB string to `/message_media/{mediaId}` -> `PERMISSION_DENIED`.
16. **Unauthorized Employee Deletion / Self-Deletion**: `ADMIN`, `STAFF`, or cross-tenant `OWNER` attempts to delete a `staff`, `memberships`, `users`, or `messages` doc, or `OWNER` attempts to delete their own `OWNER` membership -> `PERMISSION_DENIED`.
17. **Suspended Agency Write Attempt**: Member of a `Suspended` agency tries to create or update patients, appointments, staff, or messages -> `PERMISSION_DENIED`.
18. **Unverified Platform Admin Email Spoof**: User with `email: 'riteshlalganj4@gmail.com'` and `email_verified: false` tries to list `/agencies` or suspend an agency -> `PERMISSION_DENIED`.


