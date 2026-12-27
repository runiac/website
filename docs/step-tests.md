---
title: Step tests
slug: /step-tests
---

Put Go tests in a `tests` folder inside a step, and runiac runs them right after it deployed the step. Regional resources have their own in `regional/tests`. [examples/step-tests](https://github.com/Optum/runiac/tree/main/examples/step-tests) is a small project that you can run without a cloud account.

- `runiac deploy` compiles the tests in a container before it deploys anything, so Go does not have to be installed. When a test does not compile, nothing is deployed. The versions in the nearest `go.mod` are used. Without one, runiac takes the newest version of each module.
- Set `go_image` in `runiac.yml` when your network has its own copy of the `golang` image. `GOPROXY`, `GOPRIVATE`, `GONOSUMDB` and `GOSUMDB` are passed on. runiac does not pass on a login for private Go modules, so use a `vendor` folder for those.
- To use your own program instead, such as a script or tests that you compile yourself, name it `tests/tests.test`. It has to run in the container.
- The next steps of the track wait until the tests passed, and do not deploy when they failed. Failed tests in `_pretrack` stop the other tracks, and failed tests in the primary region stop the regional ones. Use `wait_for_tests: false` or `--wait-for-tests=false` to deploy the next steps while slow tests run. The run still fails when a test fails.
- A failed test runs again, `max_test_retries` times (2 by default) with 20 seconds in between, because something that was just deployed can still be starting.
- Tests do not run in a dry run, or with the ARM runner.

## Test without a deploy

`runiac test` runs the tests against what is already deployed. It never plans, deploys or changes anything:

```bash
runiac test -e dev
runiac test -e dev -s app/api
```

- The tests come from the folder you are in, so you can change a test and try it right away.
- With `-s`, only the tests of those steps run. runiac still reads the outputs of the earlier steps that they can use.
- Pass the same `-e`, `--pull-request`, `--local` and `TF_VAR_` variables as for the deploy. The regions and the account come from the record of the environment.
- A failed test is not tried again, unless you use `--max-test-retries`. The tests of the other steps still run.
- It ends with exit code 0 when every test passed. It ends with 1 when a test failed, when a step with tests is not deployed or its tests do not compile, or when there was nothing to test.
- The steps are read at the same time. Tests still wait for the outputs of earlier steps that they can use.
- It reads the Terraform state without locking it, and needs the terraform runner.

## Read the results

A deploy and `runiac test` both end with the same list. It is also at the top of `.runiac/report/summary.md`, and so of the comment that the [example workflow](github-actions.md) puts on a pull request:

```
Tests: 1 of 3 steps failed

✗ app/storage
    TestStorageIsLockedDown
      the firewall lets unknown networks in
✓ app/api, app/network

Test it again:  runiac test -e dev -s app/storage
Full output:    .runiac/report/step-tests
```

- The reason is what the test said with `t.Error` or `t.Log`, up to 10 lines for each test. Do not let a test print a secret, because the comment on the pull request shows it too.
- The log does not have the output of tests, unless you use `--log-level debug`. `runiac test` also leaves out how each step is read. `.runiac/report/step-tests` always has all of it, as JUnit XML for CI and as a log. `summary.json` has the result of each test.

- A deploy with [`--repeat-check`](#check-that-a-deploy-settles) has its result in the same list, which then starts with `Tests and repeat check:`. "Test it again" only names steps whose tests failed or did not run.

## Helper code for tests

runiac brings a small Go package that reads the outputs of the run and resources in Azure:

```go
package tests

import (
	"testing"

	"github.com/optum/runiac/pkg/testkit"
)

func TestStorageNeedsHTTPS(t *testing.T) {
	step := testkit.Load(t)

	var account struct {
		Properties struct{ SupportsHTTPSTrafficOnly bool }
	}
	testkit.Azure(t, step.Output(t, "storage_account_id"), "2023-01-01", &account)

	if !account.Properties.SupportsHTTPSTrafficOnly {
		t.Error("the account accepts traffic without HTTPS")
	}
}
```

| Function | What it does |
| --- | --- |
| `Load(t)` | Reads the environment, step, region and outputs |
| `step.Output(t, name)` | An output of the step itself. The test fails when it is missing or empty |
| `step.From(t, "pretrack-core", name)` | An output of an earlier step |
| `step.Prefix()` | What names start with in a copy made with `--local` or `--pull-request` |
| `Azure(t, id, apiVersion, &into)` | Reads a resource, and waits up to a minute for a new one. It only reads, and uses the same `ARM_` variables as Terraform, or the login of the Azure CLI. Only for the public cloud of Azure |
| `Eventually(t, limit, check)` | Tries until `check` returns no error |

- There is nothing to install. runiac adds the package when it compiles the tests, in the version of the `runiac` command.
- It is optional. Tests with their own helper code, or without any, work as before.
- To let your editor find the package, add this to `go.mod`. The folder is there after the first `runiac test` or `runiac deploy`:

  ```
  require github.com/optum/runiac/pkg/testkit v0.0.0

  replace github.com/optum/runiac/pkg/testkit => ./.runiac/testkit
  ```

## What a test can read

`RUNIAC_OUTPUTS_FILE` is the path of a JSON file with what the test can use:

```json
{
  "environment": "dev",
  "track": "app",
  "step": "api",
  "region": "centralus",
  "region_type": "primary",
  "outputs": { "url": "https://api.example.com" },
  "steps": { "network": { "vnet-id": "..." } },
  "sensitive_outputs": ["network.password"]
}
```

`outputs` are those of the step itself, and `steps` has those of the steps before it. Sensitive outputs are left out, and only their names are listed. All outputs are also in variables, such as `TF_VAR_url` and `TF_VAR_network-vnet-id`, including the sensitive ones. A shell script cannot read a name with a hyphen, so use the file there.

## Check that a deploy settles

Some resources change in every run, for example because the cloud stores a value in another form than your code has it. Use `--repeat-check`, or `repeat_check: true`, to find them. runiac then plans each step that changed something again, right after its apply. When that plan still has changes, the run fails, and the list at the end says which ones. Later steps are still deployed.

This costs one more plan for each step that changed. A step that passes can be skipped in the next run, if skipping is on.
