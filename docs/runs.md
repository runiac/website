---
title: Stopping a run and its files
slug: /runs
---

## Stop a run

- **Ctrl-C during a deploy** lets the steps that are being applied finish, which can take minutes. Terraform then knows everything it created, and the next deploy continues from there.
- **Ctrl-C a second time**, or a cancelled CI job, stops Terraform at once. It saves its state, but what it was just creating can be left out, because the provider stops waiting for the cloud. The report names those resources.
- **Ctrl-C during a destroy** stops it at once. What is left stays in the state, so you can run the destroy again.

When a deploy says that a resource already exists, the report shows its ID and two ways to continue: delete it, or add an `import` block to the step to keep it.

A command that has no output for 30 seconds, such as a plan or a step test that waits, is mentioned in the log as still running.

## What a run leaves on your machine

| Where | What | Can it be deleted? |
| --- | --- | --- |
| `.runiac/report` | `summary.md` and `summary.json` of the last run. `summary.md` starts with the results of its step tests. `step-tests` has everything that those tests said | Yes |
| `.runiac/mirror` | Providers and modules. What no run used for 30 days is removed | Yes, the next run downloads them again |
| `.runiac/tests` | Compiled step tests of the last deploy or `runiac test` | Yes |
| `.runiac/tfstate` | State of steps with a local backend. In `not-saved`: a state that could not be written to its backend, the log says how to restore it | No |
| `.runiac/.azure`, `.runiac/.aws`, `.runiac/.config` | Logins of the cloud command line tools | Yes, you have to log in again |
| Docker image `<project>-deployed:<environment>` | Image of the last deploy, which `runiac destroy` uses | Only after the environment is destroyed |

Do not let builds that you trust less, such as those of forks, share `.runiac/mirror` with builds that can deploy. They could change what is in it.
