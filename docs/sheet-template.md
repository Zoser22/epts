# Spreadsheet template

`setupSpreadsheet()` creates these sheets and headers for you. This page is for reference, or if you prefer to set them up by hand. Row 1 holds the headers exactly as written; the script finds columns by name, so their order doesn't matter and extra columns are ignored.

| Sheet | Columns |
| --- | --- |
| **Employees** | `employee_id`, `employee_name`, `access_code_hash`, `department`, `active_status` |
| **KPIs** | `kpi_id`, `kpi_name`, `description`, `target`, `active_status`, `sort_order` (optional) |
| **Performance** | `report_id`, `employee_id`, `kpi_id`, `reporting_month`, `reporting_year`, `target`, `actual`, `achievement_percentage`, `submission_date`, `updated_at` |
| **Settings** | `current_reporting_month`, `current_reporting_year`, `reporting_period_status` (one data row) |

Rules:

- `active_status` is `ACTIVE` or `INACTIVE`. `reporting_period_status` is `OPEN` or `CLOSED`.
- `report_id` is `EMPLOYEE_ID|YYYY-MM|KPI_ID`, for example `EMP-001|2026-12|K01`. It is the unique key for one employee, KPI and month.
- `target` in Performance is a copy of the KPI target when the report was saved, so later target changes never rewrite closed months.
- `access_code_hash` is written only by the app. Never type a code into this column.
- Add employees and KPIs through the admin screens, not by hand, so codes are generated and hashed correctly.
