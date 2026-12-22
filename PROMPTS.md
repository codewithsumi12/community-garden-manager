# PROMPTS.md

Prompt sequence used to build this project, following the brief's
test-driven, iterative workflow.

1. "Read the full brief first: Walking Skeleton for Community Garden Manager.
   Core requirement is end-to-end connectivity — prove the React frontend
   can talk to the backend. UI styling is secondary but must follow a clean
   monochromatic corporate design with 16px/32px spacing."

2. "Write the acceptance checklist before code: happy path (clear interface,
   immediate response, structured data), unhappy path (empty state showing
   exactly 'No data found', loading indicator for slow connections, red
   highlights on invalid fields), and NFRs (ARIA labels + keyboard
   navigation, telemetry console log, XSS sanitization)."

3. "Design the data model: a plots table with id, code, gardener, crop,
   size_sqft, status (available/planted/growing/ready) and created_at.
   Plot codes must be unique."

4. "Build the Express backend first with GET /api/health, GET/POST
   /api/plots, PATCH and DELETE /api/plots/:id. Validate inputs, sanitize
   text, and return structured JSON errors with correct status codes
   (400 invalid, 404 not found, 409 duplicate code)."

5. "Build the React frontend: Google staff sign-in, connection indicator
   driven by /api/health, summary counts, add-plot form with red validation,
   searchable plot cards with status change and remove actions, loading
   spinner, and the exact 'No data found' empty state."

6. "Add the telemetry simulation: log
   '[Analytics] User interacted with Walking Skeleton' whenever a primary
   action completes."

7. "Deploy the same API routes on Cloudflare Pages Functions with a D1
   database so the live site is fully working, keep the Express server in
   the repo for local development, and verify the whole flow on the live
   deployment: health check, login gate, add plot, status change, search,
   empty state and validation."

8. "Run ESLint and fix everything until there are zero warnings and no
   unused imports. Write the README usage guide and this PROMPTS.md log."
