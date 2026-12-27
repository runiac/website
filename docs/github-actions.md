---
title: GitHub Actions
slug: /github-actions
---

The [example workflows](https://github.com/Optum/runiac/tree/main/examples/github-actions) in the runiac repository give every pull request its own environment, and check for drift every night.

## An environment for every pull request

The first workflow gives every pull request its own copy of the infrastructure:

- When a pull request is opened or updated, it posts what would change in `dev` as a comment, with the timeline of the run. Then it deploys a copy for the pull request.
- When the pull request is closed or merged, it destroys that copy with the image that deployed it.

It needs runiac 0.1.0 or newer.

## Set it up

1. Copy [`.github`](https://github.com/Optum/runiac/tree/main/examples/github-actions/.github) to the root of your repository. Change the version, region and environment names in `.github/workflows/runiac.yml` if yours are different.
2. Keep the Terraform state in `azurerm`, `s3` or `gcs`, and use `${var.runiac_environment}` in the `key` or `prefix` of every `backend.tf`. A `local` state is lost when the job ends.
3. Add this to `runiac.yml`, with your own names in lowercase:

   ```yaml
   image_repository: ghcr.io/my-org/my-project-runiac

   environments:
     dev:
       protected: true
     "pr-*":
       kind: pull-request
       max_deletes: 20 # optional, stops a deploy that deletes more than this
   ```

4. Set up the login to Azure, see below.

The image holds everything in your project folder that `.dockerignore` does not leave out. Keep the package private.

## Log in to Azure without a secret

GitHub proves to Azure which repository a job belongs to, so there is no password to store or renew.

1. Create an app registration in Microsoft Entra ID, and a service principal for it.
2. Add a federated credential to it, with issuer `https://token.actions.githubusercontent.com`, audience `api://AzureADTokenExchange` and one of these subjects:
   - `repo:my-org/my-project:pull_request` for a repository that was created before 15 July 2026
   - `repo:my-org@<owner id>/my-project@<repository id>:pull_request` for a newer, renamed or moved one. `gh api repos/my-org/my-project --jq '.owner.id, .id'` shows both numbers.
3. Give the service principal the roles it needs: usually `Contributor` on the subscription, and `Storage Blob Data Contributor` on the storage account with the state. Set `use_azuread_auth = true` in `backend.tf` to use the second one.
4. Add the repository variables `ARM_CLIENT_ID`, `ARM_TENANT_ID` and `ARM_SUBSCRIPTION_ID`. They are not secret.
5. If your `entrypoint.sh` logs in with the Azure CLI, let it skip that when `ARM_USE_OIDC` is `true`. Terraform logs in by itself.
6. If your step tests log in to Azure themselves with `ARM_CLIENT_SECRET`, let them use the token of GitHub when `ARM_USE_OIDC` is `true`.

To keep the login away from everything else in the subscription, create one resource group for all pull requests and give the login `Contributor` on that group only. The steps then use the group with a `data` block instead of creating one, and need `resource_provider_registrations = "none"` in the `azurerm` provider.

To use a client secret instead, follow the comment in the workflow and add the secret `ARM_CLIENT_SECRET`.

## Check for drift every night

[`runiac-drift.yml`](https://github.com/Optum/runiac/tree/main/examples/github-actions/.github/workflows/runiac-drift.yml) is a separate, optional workflow. It looks for changes that were made to `dev` outside of runiac, and fails when it finds some. The report is on the page of the run, and GitHub sends an email about a failed scheduled run.

1. Set `skip_unchanged: true` for `dev` in `runiac.yml`. Without it, every deploy plans every step and there is nothing to check.
2. Use the same `concurrency` group in the workflow that deploys `dev`, so that they never run at the same time.
3. Give both workflows the same variables and settings. A step with other settings is not checked, and the report says so.
4. Add a federated credential for the default branch, with a subject that ends in `:ref:refs/heads/main`. The login can be read-only on the resources, but needs to write to the storage account of the state, where runiac keeps its record.

## Good to know

- The comment about the environment starts with the results of the step tests, and why a test failed. The workflow keeps everything that the tests said as `step-tests`, on the page of the run.
- Everyone who can push a branch to the repository can run code with this login. Use a subscription that only has temporary environments and `dev`, and give the login as few rights as possible. Pull requests from forks and from Dependabot are left out, because nobody has reviewed their code yet.
- The plan of an environment that was never deployed is not complete, because later steps need values from earlier ones. The comment says which steps are missing.
- A newer push waits until the running deploy is done, so that nothing is left half made.
- The report can hold error messages of Terraform. Everyone who can read the pull request can read the comment.
- If a destroy fails, run the job again. It continues where it stopped.
