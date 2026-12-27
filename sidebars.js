module.exports = {
  docs: [
    "introduction",
    {
      type: "category",
      label: "Getting Started",
      items: [
        "install",
        "get-started-terraform-azu",
        "get-started-arm-azu",
        "get-started-terraform-gcp",
        "upgrade-0.1",
      ],
    },
    {
      type: "category",
      label: "Fundamentals",
      items: ["steps", "tracks", "runners", "containers", "multi-region"],
    },
    {
      type: "category",
      label: "Environments",
      items: ["environments", "ephemeral-environments", "destroy", "drift"],
    },
    {
      type: "category",
      label: "Deploying and testing",
      items: ["step-tests", "faster-deploys", "runs", "github-actions"],
    },
    {
      type: "category",
      label: "Reference",
      items: ["settings", "experimental"],
    },
  ],
};
