# Sitemap — {{CLINIC_NAME}}

## Public Routes (No Auth)

| Route | Page | Description |
|-------|------|-------------|
| `/login` | Login | Email/password + OAuth login |
| `/register` | Register | New user registration |
| `/forgot-password` | Forgot Password | Password reset request |
| `/reset-password` | Reset Password | Password reset form |
| `/auth/callback` | OAuth Callback | OAuth redirect handler |

## Patient Portal

| Route | Page | Description |
|-------|------|-------------|
| `/dashboard` | Dashboard | Patient home / overview |
| `/appointments` | Appointments | Book & manage appointments |
| `/messages` | Messages | Doctor-patient messaging |
| `/documents` | Documents | Medical documents & reports |
| `/payments` | Payments | Payment history & methods |
| `/profile` | Profile | Personal information |
| `/settings` | Settings | Preferences & security |
| `/support` | Support | Support tickets |

## Doctor Portal

| Route | Page | Description |
|-------|------|-------------|
| `/doctor/dashboard` | Dashboard | Doctor home / overview |
| `/doctor/patients` | Patient List | View assigned patients |
| `/doctor/patients/:id` | Patient Detail | Individual patient view |
| `/doctor/appointments` | Appointments | Manage schedule |
| `/doctor/messages` | Messages | Patient messaging |
| `/doctor/prescriptions` | Prescriptions | Write prescriptions |
| `/doctor/settings` | Settings | Profile & preferences |

## Admin Portal

| Route | Page | Description |
|-------|------|-------------|
| `/admin/dashboard` | Dashboard | Admin overview & stats |
| `/admin/users` | User Management | Manage all users |
| `/admin/doctors` | Doctor Approvals | Approve/reject doctors |
| `/admin/settings` | System Settings | Feature flags & config |
| `/admin/audit-log` | Audit Log | System activity log |
| `/admin/phi-access` | PHI Access Log | PHI access audit |
| `/admin/support` | Support Tickets | All support tickets |
