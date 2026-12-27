---
title: Check for drift
slug: /drift
---

`runiac drift` finds changes that were made outside of runiac, for example in the Azure portal. Run it every day for an environment with `skip_unchanged: true`, so that skipped steps do not hide them:

```bash
runiac drift -e dev
```

- It plans the steps that a deploy can skip, and never applies anything. It does not change or lock the Terraform state, so it can read the state while a deploy changes it. Give both the same concurrency group in CI.
- The report lists what is different by step and resource, without values. The text of the plan is not logged.
- The next deploy plans a step with drift again, and puts it back. Until then, or until somebody undoes the change, every check reports it.
- A step without drift can be skipped for another 24 hours.
- A step that the next deploy plans anyway is not checked, for example because its code changed. The report says why. A step that a deploy just changed is only checked after another deploy found nothing left to change.
- Pass the same `-e`, `--pull-request`, `--local`, `TF_VAR_` variables and provider settings as for the deploy. The regions and the account come from the record of the environment.
- It cannot find resources that Terraform does not know about, or settings under `ignore_changes`.
- It stops with an error when skipping is off for the environment, because every deploy then plans every step.

| Exit code | Meaning |
| --- | --- |
| 0 | No drift in the steps that were checked |
| 3 | Drift was found |
| 1 | The check failed, or could not start |

To run it every night, see [GitHub Actions](github-actions.md#check-for-drift-every-night).
