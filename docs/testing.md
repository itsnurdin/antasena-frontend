# Antasena Frontend — Testing Instructions

## Prerequisites

- Node.js and Bun installed
- Repository cloned locally

## 1. Setup

From the `antasena-frontend` directory:

```bash
bun install
```

Configure the environment using `.env.example`.

## 2. Code Validation

```bash
bun run lint
bunx tsc --noEmit
```

## 3. Frontend Tests

```bash
bun run test
```

## 4. Start Frontend

```bash
bun run dev
```

Open http://localhost:3000

## 5. Manual Verification

Check the following:

- Jobs page displays the available Morax jobs.
- Search and filtering work correctly.
- Selecting a job opens its details.
- Job details display the correct information.
- Execution history displays Airflow runs.
- Loading, empty, and error states display correctly.
- Navigation and layout work on desktop and mobile.

## 6. Expected Results

- Code validation passes.
- Automated tests pass.
- Pages load without errors.
- Job information matches backend responses.
- Execution history displays correctly when Airflow data is available.

## Notes

- Backend API access is required for live job data.
- Mocked tests can run without Airflow or Docker.
- Live integration testing requires a configured backend and Airflow environment.
```

Then commit it from your frontend repository:

```bash
git add docs/TESTING.md
git commit -m "docs: add frontend testing instructions"
git push
```

**My recommendation:** Add each testing file to its respective feature branch (`feature/airflow-runs-api` and `feature/airflow-runs-page`).

That way, your supervisor can review and test the backend and frontend independently, without needing to configure the entire system immediately.