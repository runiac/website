---
title: Destroy an environment
slug: /destroy
---

`runiac destroy` removes an environment that an earlier run deployed, for example when a pull request closes:

```bash
runiac destroy -e pr --pull-request 128
```

- Pass the same `-e`, `--pull-request` and `--local` as for the deploy. The regions and the account come from a record that `runiac deploy` keeps next to the Terraform state, in `runiac-environments`. This also works on another machine, as long as the state is not local.
- Steps are destroyed in the reverse order of a deploy. When one fails, the steps it may depend on are left in place, and the run fails. Run the command again to continue.
- The record lists every region, account and step that was deployed. When something is left after a destroy, for example because the primary region was changed since, the run fails and names it. The next `runiac destroy` continues there.
- The deployment ring comes from the record too. A different `--deployment-ring` is refused.
- `--dry-run` shows what would be destroyed.
- It uses the image of the last deploy, also when the code has changed since. That image has to be on this machine, or in the `image_repository` of `runiac.yml`. Otherwise it gives a warning and uses the code in this folder, which does not destroy steps that are no longer in it. Use `--current-code` to choose that yourself.
- To destroy from another machine, such as a CI runner, set `image_repository: ghcr.io/my-org/my-project`. Every deploy then pushes its image there, and `docker` has to be logged in. runiac only pulls from this repository.
- The empty Terraform workspaces are removed too. Azure Storage, S3 and Google Cloud Storage can keep a small, empty state for the `default` workspace.
- Let CI start only one run per environment at a time, because two runs can overwrite each other's record.
- Only the Terraform runner is supported, with an `azurerm`, `s3`, `gcs` or `local` backend. For an environment without a record, pass `--primary-regions` and `--regional-regions`.

## Deploy and destroy in one run

`runiac deploy --self-destroy` destroys everything right after the deploy, which is useful to test a project from start to end. It also destroys what earlier runs deployed to the same environment, and it is refused for a [protected environment](environments.md).
