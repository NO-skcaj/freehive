## API Reference

### Projects

| Method   | Route                                  | Description                                                                 |
|----------|---------------------------------------|-----------------------------------------------------------------------------|
| POST     | /api/projects/<name>/tasks/restart    | Restart tasks in a project. Accepts `task`, `dependents`, `failed`, `all`, and optional `feedback` text applied to explicitly restarted seed task(s) and included in the next worker prompt. |
| GET      | /api/projects/<name>/reviews          | `project.task.review` lists stored review rows with optional task/status/limit filters. |
| POST     | /api/projects/<name>/tasks/<task>/review | `project.task.review` with `run: true` runs the reviewer on a succeeded task and applies any returned restarts. |

### API Fields

- `review_feedback`: Feedback from the reviewer for a task restart.
- `review_restarts`: Number of times a task has been restarted by the reviewer.
- `review_feedback_history`: History of review feedback for a task.
- `POST /api/projects/<name>/tasks/<task>/review`: Review a specific task and optionally apply restarts.
- `GET /api/projects/<name>/reviews`: List stored review rows with optional filters.

### Agentic Task Review Flow

Reviews run after a task passes its tests. The reviewer sees the original plan requirements, plan document, and the full task tree. It may return a `restarts` list of `{task, feedback, dependents}` directives, allowing it to restart **any task in the plan tree**. Restarting resets the target and its transitive dependents by default, unless `dependents: false` is specified. Old results/context are cleared, active work is cancelled, and reviewer feedback is injected into the next worker prompt with the original plan requirements and task requirements/tests. Plan requirements/tests remain unchanged. A running plan wakes up, while a finished plan reopens and resumes. Each task allows at most 3 accepted reviewer restarts. Review failures, invalid JSON, unknown task IDs, and limit rejections never fail the task or plan. Tasks store `review_feedback`, `review_feedback_history`, and `review_restarts`.