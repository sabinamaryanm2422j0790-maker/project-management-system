# Project Management System (PMS)

An enterprise-grade, responsive, role-based Project Management System designed for software organizations, educational institutions, colleges, engineering departments, and project-driven businesses.

---

## 🌟 Key System Capabilities

- **Role-Based Access Control (RBAC)**: Distinct permissions and personalized dashboards for **Admin**, **Project Manager**, **Team Member**, and **Client**.
- **Interactive Drag-and-Drop Kanban Board**: Columns (`To Do`, `In Progress`, `Review`, `Completed`) with immediate status persistence, automatic project progress recalculation, and live activity logging.
- **Strategic Milestone Roadmap**: Visual timeline tracking milestones, progress percentages, sign-offs, and completion dates.
- **Team Workload & Personnel Roster**: Live capacity calculations (Optimal, High Load, Available) based on task volume and estimated hours.
- **Multi-View Project Calendar**: Month, Week, and Day views displaying project deadlines, task due dates, milestones, and architectural meetings.
- **Document & Artifact Repository**: Secure file management supporting PDF, DOCX, XLSX, PPTX, JPG, PNG, and ZIP archives with download simulation and review gates.
- **Threaded Collaboration & Mentions**: Discussions supporting `@mentions` (e.g. `@Devon Vance`), timestamped replies, and notification alerts.
- **Real-Time Notification Hub**: Interactive notification bell with unread counters, category filtering, and direct navigation links.
- **Reports & Analytics**: Comprehensive reports (Project Status, Progress, Task Completion, Overdue Tasks, Team Performance, Milestones) with one-click **Excel / CSV export** and print-ready layout.
- **Global 'Export to PDF' & Chart Snapshots**: Client-side PDF generation powered by `jspdf` and `html2canvas`. Every individual analytic chart (*Project Status Distribution*, *Budget Burn Matrix*, *Task Velocity Pipeline*, *Team Resource Capacity*) and audit table features a dedicated **"Download as PDF"** button for instantaneous snapshot exports. Additionally includes full multi-page formatted reports with executive KPI headers, department filters, and official sign-off blocks.
- **Full Activity & Audit Trail**: Immutability log tracking `User → Action → Target Object → Timestamp`.
- **Relational SQL Database Script**: Complete MySQL / PostgreSQL schema file (`database/project_management.sql`) with tables, foreign keys, indexes, and seeded data.

---

## 👥 User Roles & Permissions Matrix

| Feature / Action | Admin | Project Manager | Team Member | Client |
| :--- | :---: | :---: | :---: | :---: |
| **All Projects Overview** | ✅ | ✅ | Assigned Only | Assigned Only |
| **Create / Delete Projects** | ✅ | ✅ | ❌ | ❌ |
| **Assign PM / Team Members** | ✅ | ✅ | ❌ | ❌ |
| **Create & Assign Tasks** | ✅ | ✅ | ❌ | ❌ |
| **Update Task Status / Kanban** | ✅ | ✅ | ✅ | ❌ |
| **Manage Milestones** | ✅ | ✅ | View Only | View / Sign-off |
| **Manage Team Directory** | ✅ | ✅ | View Only | View Only |
| **Upload Project Files** | ✅ | ✅ | ✅ | Approved Only |
| **Executive Reports & CSV Export** | ✅ | ✅ | Personal | Deliverables |
| **System Settings & Audit Log** | ✅ | View Only | ❌ | ❌ |

---

## 🚀 Quick Start & Installation

### Prerequisites
- **Node.js** (v18.0.0 or higher)
- **npm** (v9.0.0 or higher)
- (Optional) **MySQL 8.0+** or **PostgreSQL 14+** for standalone SQL execution

### Local Execution Instructions

1. **Clone or open the repository in VS Code**:
   ```bash
   cd project-management-system
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the local development server**:
   ```bash
   npm run dev
   ```

4. **Open in browser**:
   Navigate to `http://localhost:3000` to launch the application.

---

## 🗄️ Relational Database Setup (MySQL / PostgreSQL)

The complete SQL database schema with 12 normalized tables, foreign keys, unique constraints, and sample data is located at:
```
database/project_management.sql
```

### Steps to import into MySQL:
```bash
# 1. Log in to MySQL server
mysql -u root -p

# 2. Run the SQL script
source database/project_management.sql;

# 3. Confirm tables were created
USE pms_enterprise;
SHOW TABLES;
```

### Tables Created:
1. `roles`: Role-based definitions (`admin`, `project_manager`, `team_member`, `client`)
2. `departments`: Academic & engineering divisions
3. `categories`: Project classification taxonomy
4. `users`: Credentials, hashed passwords, contact info, skills JSON
5. `projects`: Project code, budget, spent budget, priority, status, dates
6. `project_members`: Many-to-many junction between projects and assignees
7. `tasks`: Work items with hours, workflow statuses, priority, and assignees
8. `milestones`: Strategic timeline gates with completion milestones
9. `documents`: File catalog, categories, sizes, and approval gates
10. `comments`: Threaded comments with `@mentions` and parent replies
11. `notifications`: Alert center records with unread states
12. `activities`: Audit log tracking user actions

---

## 🧪 Testing & Verification Guide

1. **Role Simulation**: Click the **Simulate Persona** badge in the top navigation bar to test the application as **Sarah Jenkins (Admin)**, **Alex Rivera (Project Manager)**, **Devon Vance (Team Member)**, or **Elena Rostova (Client)**.
2. **Kanban Drag-and-Drop**: Navigate to the **Kanban Board** tab and drag any task card between `To Do`, `In Progress`, `Review`, and `Completed`. Observe the automatic project progress recalculation and audit log record.
3. **Global Search**: Press `⌘K` or `Ctrl+K` (or click the search bar) to execute instantaneous spotlight searches across projects, tasks, members, and documents.
4. **Milestone Delivery**: Navigate to **Milestones** and toggle a milestone to "Completed".
5. **Excel / CSV Export**: Go to **Reports & Analytics**, pick any report (e.g. *Project Status*, *Team Performance*), and click **Export Excel / CSV** to download the generated `.csv` file.
6. **Data Reset**: Click your profile picture at the top right and select **Reset to Clean Demo Data** anytime.
