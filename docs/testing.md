# Antasena Frontend — Testing Instructions

## Prerequisites

- Node.js and Bun installed
- Repository cloned locally

## 1. Setup

From the `antasena-frontend` directory:

```bash
bun install
```

Configure the environment using `.env.example` (local development only; leave `NEXT_PUBLIC_API_URL` empty for the release build, see README).

## 2. Code Validation

```bash
bun run check
bun run lint
bun run typecheck
```

## 3. Frontend Tests

```bash
bun run test
```

The tests are vitest with happy-dom (128 tests in 17 files on 2026-11-04; 359 tests in 51 files on 2026-11-23, 1 skipped without `ANTASENA_BACKEND_CONTRACT_DIR`). Run them on the CI/VM runner, not on a laptop, when the operator asks for that.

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
