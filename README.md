# Attendify -- HRMS & Workforce Management System

Attendify is a web-based Human Resource Management System (HRMS)
designed to centralize employee administration, attendance tracking,
leave management, and workforce operations.

Built with **Next.js, JavaScript, MongoDB, NextAuth.js v5, and Tailwind
CSS**, Attendify provides role-based experiences for Employees,
Managers, HR, and Administrators. It brings together attendance
workflows, GPS-based location verification, QR attendance, leave
requests, attendance corrections, holiday management, reporting, and
configurable attendance policies.

> **Project tagline:** Simplifying HR Operations. Empowering Workforce
> Management.

------------------------------------------------------------------------

## Table of Contents

-   [Features](#features)
-   [User Roles](#user-roles)
-   [Attendance Rules](#attendance-rules)
-   [Technology Stack](#technology-stack)
-   [Project Structure](#project-structure)
-   [Getting Started](#getting-started)
-   [Environment Variables](#environment-variables)
-   [Running the Application](#running-the-application)
-   [Database Configuration](#database-configuration)
-   [Security](#security)
-   [Contributing](#contributing)
-   [License](#license)

------------------------------------------------------------------------

## Features

### 1. Role-Based Dashboards

Dashboards present information according to the logged-in user's role
and access.

-   **Employee:** personal attendance, leave balance, leave requests,
    and relevant updates.
-   **Manager:** team information and pending approval workflows.
-   **HR:** workforce information, attendance visibility, and
    administrative views.
-   **Admin:** organization-wide administration and configuration.

Dashboard data and available actions should be restricted by server-side
authorization, not only by hiding navigation links.

### 2. Employee Management

-   Create and manage employee profiles.
-   Maintain employee codes and employee information.
-   Assign employees to departments.
-   Assign reporting managers.
-   Manage employee status and work schedules.
-   Support employee-specific office timings.

### 3. Department Management

-   Create and update departments.
-   Organize employees by department.
-   Associate employees with departments.
-   Provide department-level workforce visibility.

### 4. Attendance Management

-   Employee check-in and check-out.
-   Record attendance timestamps and working duration.
-   Capture GPS coordinates during attendance actions.
-   Validate office attendance against configured office coordinates and
    radius.
-   View attendance history and records.
-   Support office and work-from-home attendance workflows.
-   Apply attendance rules based on employee work schedules.

### 5. QR Code Attendance

-   QR-based attendance workflow.
-   Static QR configuration.
-   Attendance check-in and check-out through the configured QR
    workflow.
-   Apply the relevant attendance and location checks.

### 6. Late Arrival Management

-   Employees can submit late arrival requests.
-   Managers and Administrators can review requests according to their
    permissions.
-   Track approval and rejection status.
-   Apply the configured late-arrival and half-day policy.
-   HR can have visibility without being granted approval authority.

### 7. Attendance Corrections

-   Attendance corrections overview.
-   Employee correction requests.
-   Correction request tracking.
-   Correction recovery workflow.
-   Review and approval workflows based on assigned access.
-   Attendance correction history and audit visibility.

### 8. Attendance Review, Reports & Audit Logs

-   Attendance review.
-   Employee-wise and date-wise attendance views.
-   Attendance summaries and reporting.
-   Monthly attendance analysis.
-   Attendance audit records.
-   Visibility into attendance-related changes and corrections.

### 9. Leave Management

-   Submit leave applications.
-   Support full-day and half-day leave requests.
-   View leave request history and status.
-   Manager approval workflow.
-   Track annual leave balances.
-   Calculate leave duration with applicable non-working days excluded.
-   Apply automatic leave deductions where required by attendance
    policy.

**Annual leave configuration currently described for the project:**

-   12 annual leaves credited yearly.
-   One combined annual leave bucket.
-   Half-day leave support.
-   Leave balance deductions can be recorded even if the balance becomes
    negative.

### 10. Holiday Management

-   Create and manage company holidays.
-   Maintain holiday dates and status.
-   Display upcoming holidays.
-   Exclude applicable holidays from attendance and leave calculations.

### 11. HR & Attendance Settings

Attendance policy is stored in the MongoDB `settings` collection under
the document ID `attendance_policy`.

The existing policy document includes configuration such as:

-   Default office start and end times.
-   Grace period.
-   Latest check-in time.
-   Office latitude and longitude.
-   Office attendance radius.
-   WFH GPS radius setting.
-   GPS requirements for office and WFH attendance.
-   Required working minutes.
-   Late-arrival approval requirement.
-   Automatic half-day after cutoff.
-   Static QR enablement.
-   Compensatory-off setting.

Settings can be managed through the Settings interface by authorized
users. The attendance and leave workflows must read the persisted policy
values when applying business rules.

------------------------------------------------------------------------

## User Roles

Attendify is designed around four primary roles:

  -----------------------------------------------------------------------
  Role                                Typical access
  ----------------------------------- -----------------------------------
  **Employee**                        Personal dashboard, attendance,
                                      leave requests, correction
                                      requests, and holiday calendar

  **Manager**                         Team visibility, employee-related
                                      views, attendance review, and
                                      permitted approval workflows

  **HR**                              Workforce administration,
                                      department management, attendance
                                      reporting, audit visibility, and HR
                                      settings

  **Admin**                           Organization-wide administration,
                                      employee management, attendance
                                      configuration, and permitted
                                      approval workflows
  -----------------------------------------------------------------------

Actual access should be controlled by the application's role and
permission checks. Manager approval scope should be limited to employees
who report to that manager. HR visibility does not automatically imply
approval permission.

------------------------------------------------------------------------

## Attendance Rules

The attendance system supports configurable policies and
employee-specific work schedules.

-   Grace period is calculated from the employee's scheduled start time.
-   The late-arrival cutoff is based on the employee's scheduled start
    time plus the configured grace period.
-   Late-arrival requests follow the configured approval workflow.
-   Automatic half-day handling can apply after the cutoff when enabled
    and when approval has not been granted.
-   Standard required working minutes are configurable.
-   Saturday WFH can use a separate minimum working-duration rule.
-   Sundays and active holidays are treated as non-working days.
-   Saturday attendance depends on the employee's configured Saturday
    schedule and attendance mode.
-   Office GPS validation uses the configured office coordinates and
    radius.
-   WFH workflows capture GPS according to the configured WFH policy.
-   Attendance-related leave deductions should be idempotent to avoid
    duplicate deductions.

> Keep the attendance policy and its helper functions consistent.
> Changing a setting in the database or Settings page only affects
> attendance behavior when the relevant attendance APIs read and apply
> that setting.

------------------------------------------------------------------------

## Technology Stack

  Technology                Purpose
  ------------------------- -----------------------------------
  Next.js App Router        Application framework and routing
  React                     User interface
  JavaScript                Application development
  MongoDB                   Database
  Native MongoDB Driver     Database access
  NextAuth.js v5            Authentication and sessions
  Tailwind CSS              Styling and responsive layouts
  Lucide React              Interface icons
  Browser Geolocation API   GPS location capture
  QR code workflow          QR-based attendance

------------------------------------------------------------------------

## Project Structure

The project uses the Next.js App Router. The following is a **logical
example** of how the application is organized; adjust it to match the
actual repository structure.

``` text
attendify/
├── app/
│   ├── api/
│   │   ├── attendance/
│   │   ├── employees/
│   │   ├── departments/
│   │   ├── leaves/
│   │   ├── holidays/
│   │   └── settings/
│   │
│   └── (dashboard)/
│       └── dashboard/
│           ├── employees/
│           ├── departments/
│           ├── attendance/
│           ├── leaves/
│           ├── holidays/
│           └── settings/
│
├── components/
│   ├── attendance/
│   ├── dashboard/
│   ├── employees/
│   └── holidays/
│
├── lib/
│   ├── attendance/
│   ├── leaves/
│   ├── validations/
│   ├── mongodb.js
│   └── permissions.js
│
├── public/
├── .env.example
├── package.json
└── README.md
```

------------------------------------------------------------------------

## Getting Started

### Prerequisites

Before running the application, make sure you have:

-   [Node.js](https://nodejs.org/) installed.
-   A running MongoDB instance or MongoDB Atlas database.
-   npm (included with Node.js) or another supported package manager.
-   The required environment variables configured.

### 1. Clone the Repository

``` bash
git clone YOUR_REPOSITORY_URL
cd attendify
```

Replace `YOUR_REPOSITORY_URL` with the actual GitHub repository URL.

### 2. Install Dependencies

``` bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root.

Example:

``` env
MONGODB_URI=your_mongodb_connection_string
NEXTAUTH_SECRET=your_secure_random_secret
NEXTAUTH_URL=http://localhost:3000
```

Use the variable names expected by your actual MongoDB and
authentication configuration. Do not commit `.env.local` or real
credentials to GitHub.

### 4. Start the Development Server

``` bash
npm run dev
```

Open <http://localhost:3000> in your browser.

### 5. Create a Production Build

``` bash
npm run build
npm run start
```

------------------------------------------------------------------------

## Environment Variables

  -----------------------------------------------------------------------
  Variable                            Description
  ----------------------------------- -----------------------------------
  `MONGODB_URI`                       MongoDB connection string

  `NEXTAUTH_SECRET`                   Secret used by NextAuth.js

  `NEXTAUTH_URL`                      Application base URL, if required
                                      by the configured authentication
                                      setup
  -----------------------------------------------------------------------

Your repository may use additional environment variables. Check the
authentication, database, and deployment configuration before deploying.

------------------------------------------------------------------------

## Database Configuration

Attendify uses MongoDB with the native MongoDB driver.

The application uses collections for its HRMS workflows. Depending on
the implemented modules, these may include:

-   `users` or the configured employee/user collection.
-   `departments`
-   `attendance`
-   `leave_requests`
-   `leave_balances`
-   `holidays`
-   `settings`
-   Attendance correction and approval collections.

### Attendance Policy Document

The existing attendance policy is stored in:

``` javascript
{
  _id: "attendance_policy"
}
```

The document contains office timings, grace period, GPS configuration,
working-minute requirements, late-arrival settings, QR configuration,
and other attendance policy values.

The application should preserve existing policy fields when updating
settings. Avoid replacing the complete document when only selected
fields need to change.

------------------------------------------------------------------------

## Security

Security-sensitive operations must be validated on the server.

-   Authenticate users before allowing access to protected APIs.
-   Enforce role and permission checks in API routes and server-rendered
    pages.
-   Do not rely on sidebar visibility as an authorization mechanism.
-   Restrict managers to their direct-report employees for applicable
    workflows.
-   Separate viewing permissions from approval permissions.
-   Validate and sanitize incoming API data.
-   Keep secrets and database credentials in environment variables.
-   Do not expose sensitive employee information to unauthorized users.

------------------------------------------------------------------------

## Development Notes

-   The application uses the Next.js App Router.
-   Database operations use the native MongoDB driver.
-   Attendance and leave rules should be centralized in shared helpers
    where possible.
-   Employee-specific work schedules should be considered when
    evaluating attendance.
-   Attendance deductions should be designed to prevent duplicate
    processing.
-   UI access restrictions must be backed by server-side authorization.

------------------------------------------------------------------------

## Contributing

Contributions and improvements are welcome.

1.  Fork the repository.
2.  Create a feature branch.
3.  Make your changes.
4.  Test the affected workflows.
5.  Submit a pull request with a clear description of the changes.

For significant changes, document the affected attendance rules, leave
calculations, permissions, and database fields.

------------------------------------------------------------------------

## License

No license has been specified yet. Add a `LICENSE` file before
distributing or accepting external reuse of this project.

------------------------------------------------------------------------

## Project Summary

**Attendify** brings employee management, attendance, leave
administration, correction workflows, holiday management, and workforce
reporting together in one role-based HRMS platform.

**Attendify -- Simplifying HR Operations. Empowering Workforce
Management.**
